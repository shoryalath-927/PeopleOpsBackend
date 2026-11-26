package com.peopleops.invitation;

import com.peopleops.Roles.Role;
import com.peopleops.Roles.RoleRepository;
import com.peopleops.common.EntityNotFoundException;
import com.peopleops.employee.Employee;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.leave.LeaveSetupService;
import com.peopleops.org.Organization;
import com.peopleops.org.OrganizationRepository;
import com.peopleops.security.AuthenticatedUser;
import com.peopleops.security.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class InvitationService {

    private final InvitationRepository invitationRepository;
    private final EmployeeRepository employeeRepository;
    private final OrganizationRepository organizationRepository;
    private final RoleRepository roleRepository;
    private final EmailService emailService;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final LeaveSetupService leaveSetupService;

    @Transactional
    public InvitationResponse sendInvitation(SendInvitationRequest req, AuthenticatedUser actor) {
        // Check email not already registered in org
        if (employeeRepository.existsByEmail(req.email())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered: " + req.email());
        }
        if (invitationRepository.existsByEmailAndOrgIdAndStatus(
                req.email(), actor.orgId(), EmployeeInvitation.Status.PENDING)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Pending invitation already sent to: " + req.email());
        }

        Role role = roleRepository.findById(req.roleId())
                .orElseThrow(() -> new EntityNotFoundException("Role", req.roleId()));

        String token = UUID.randomUUID().toString();
        EmployeeInvitation invitation = EmployeeInvitation.builder()
                .orgId(actor.orgId())
                .email(req.email().toLowerCase().trim())
                .roleId(req.roleId())
                .managerId(req.managerId())
                .department(req.department())
                .token(token)
                .invitedBy(actor.employeeId())
                .status(EmployeeInvitation.Status.PENDING)
                .expiresAt(LocalDateTime.now().plusHours(72))
                .build();

        invitationRepository.save(invitation);

        // Send email async
        Organization org = organizationRepository.findById(actor.orgId())
                .orElseThrow(() -> new EntityNotFoundException("Organization", actor.orgId()));
        Employee inviter = employeeRepository.findById(actor.employeeId())
                .orElseThrow(() -> new EntityNotFoundException("Employee", actor.employeeId()));

        String inviteLink = emailService.buildLink(token);
        emailService.sendInvitationAsync(req.email(), org.getName(), inviter.getName(), token);

        log.info("Invitation sent to {} for org {} role {} link: {}", req.email(), actor.orgId(), role.getRoleName(), inviteLink);
        return new InvitationResponse(invitation.getId(), req.email(), role.getRoleName(),
                invitation.getStatus().name(), invitation.getExpiresAt(), inviteLink);
    }

    public InvitationPreview validateToken(String token) {
        EmployeeInvitation inv = invitationRepository.findByToken(token)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invalid invitation link"));

        if (inv.getStatus() == EmployeeInvitation.Status.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.GONE, "Invitation already accepted");
        }
        if (inv.isExpired()) {
            inv.setStatus(EmployeeInvitation.Status.EXPIRED);
            invitationRepository.save(inv);
            throw new ResponseStatusException(HttpStatus.GONE, "Invitation has expired");
        }

        Organization org = organizationRepository.findById(inv.getOrgId())
                .orElseThrow(() -> new EntityNotFoundException("Organization", inv.getOrgId()));
        Role role = roleRepository.findById(inv.getRoleId())
                .orElseThrow(() -> new EntityNotFoundException("Role", inv.getRoleId()));

        return new InvitationPreview(inv.getEmail(), org.getName(), org.getCode(),
                role.getRoleName(), inv.getDepartment(), inv.getExpiresAt());
    }

    @Transactional
    public String acceptInvitation(AcceptInvitationRequest req) {
        EmployeeInvitation inv = invitationRepository.findByToken(req.token())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Invalid invitation link"));

        if (inv.getStatus() != EmployeeInvitation.Status.PENDING || inv.isExpired()) {
            throw new ResponseStatusException(HttpStatus.GONE, "Invitation is no longer valid");
        }

        Role role = roleRepository.findById(inv.getRoleId())
                .orElseThrow(() -> new EntityNotFoundException("Role", inv.getRoleId()));

        // Auto-generate emp code
        long empCount = employeeRepository.findByOrgId(inv.getOrgId()).size();
        Organization org = organizationRepository.findById(inv.getOrgId())
                .orElseThrow(() -> new EntityNotFoundException("Organization", inv.getOrgId()));
        String empCode = org.getCode() + "-" + String.format("%03d", empCount + 1);

        Employee emp = Employee.builder()
                .orgId(inv.getOrgId())
                .empCode(empCode)
                .name(req.name().trim())
                .email(inv.getEmail())
                .passwordHash(passwordEncoder.encode(req.password()))
                .role(role)
                .managerId(inv.getManagerId())
                .department(inv.getDepartment())
                .joiningDate(LocalDate.now())
                .active(true)
                .build();

        emp = employeeRepository.save(emp);
        leaveSetupService.setupLeaveBalances(inv.getOrgId(), emp.getId());

        inv.setStatus(EmployeeInvitation.Status.ACCEPTED);
        invitationRepository.save(inv);

        return jwtService.generateToken(emp);
    }

    public List<InvitationResponse> listByOrg(Long orgId) {
        return invitationRepository.findByOrgIdOrderByCreatedAtDesc(orgId).stream()
                .map(inv -> {
                    String roleName = roleRepository.findById(inv.getRoleId())
                            .map(Role::getRoleName).orElse("Unknown");
                    String link = inv.getStatus() == EmployeeInvitation.Status.PENDING
                            ? emailService.buildLink(inv.getToken()) : null;
                    return new InvitationResponse(inv.getId(), inv.getEmail(),
                            roleName, inv.getStatus().name(), inv.getExpiresAt(), link);
                }).toList();
    }

    @Transactional
    public void revokeInvitation(Long id, AuthenticatedUser actor) {
        EmployeeInvitation inv = invitationRepository.findById(id)
                .filter(i -> i.getOrgId().equals(actor.orgId()))
                .orElseThrow(() -> new EntityNotFoundException("Invitation", id));
        if (inv.getStatus() == EmployeeInvitation.Status.ACCEPTED) {
            throw new IllegalArgumentException("Cannot revoke an already accepted invitation");
        }
        inv.setStatus(EmployeeInvitation.Status.EXPIRED);
        invitationRepository.save(inv);
    }
}
