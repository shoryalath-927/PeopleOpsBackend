package com.peopleops.leave;

import com.peopleops.audit.AuditLog;
import com.peopleops.audit.AuditLogService;
import com.peopleops.common.EntityNotFoundException;
import com.peopleops.common.PolicyViolationException;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.guard.DefaultPolicyGuard;
import com.peopleops.guard.GuardResult;
import com.peopleops.notification.NotificationService;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class LeaveService {

    private final LeaveRequestRepository leaveRequestRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;
    private final LeaveTypeRepository leaveTypeRepository;
    private final HolidayRepository holidayRepository;
    private final EmployeeRepository employeeRepository;
    private final DefaultPolicyGuard policyGuard;
    private final AuditLogService auditLogService;
    private final LeaveSetupService leaveSetupService;
    private final NotificationService notificationService;

    @Transactional
    public LeaveRequestResponse apply(ApplyLeaveCommand cmd, AuthenticatedUser actor) {
        GuardResult result = policyGuard.checkApplyLeave(actor, cmd);

        if (!result.allowed()) {
            auditLogService.log(actor.orgId(), actor.employeeId(), "APPLY_LEAVE",
                    actor.employeeId(), null, AuditLog.Outcome.BLOCKED, result.reason());
            throw new PolicyViolationException(result.code(), result.reason());
        }

        int days = countWorkingDays(cmd, actor.orgId());

        LeaveRequest req = LeaveRequest.builder()
                .orgId(actor.orgId())
                .employeeId(actor.employeeId())
                .leaveTypeId(cmd.leaveTypeId())
                .startDate(cmd.startDate())
                .endDate(cmd.endDate())
                .days(days)
                .reason(cmd.reason())
                .status(LeaveRequest.LeaveStatus.PENDING)
                .appliedBy(actor.employeeId())
                .build();

        LeaveRequest saved = leaveRequestRepository.save(req);
        auditLogService.log(actor.orgId(), actor.employeeId(), "APPLY_LEAVE",
                actor.employeeId(), null, AuditLog.Outcome.ALLOWED, null);
        return LeaveRequestResponse.from(saved);
    }

    public List<LeaveRequestResponse> list(AuthenticatedUser actor) {
        List<LeaveRequest> requests;
        if ("HR_ADMIN".equals(actor.roleName())) {
            requests = leaveRequestRepository.findByOrgId(actor.orgId());
        } else if ("MANAGER".equals(actor.roleName())) {
            List<Long> teamIds = employeeRepository
                    .findByOrgIdAndManagerId(actor.orgId(), actor.employeeId())
                    .stream().map(e -> e.getId()).toList();
            requests = leaveRequestRepository.findByOrgIdAndEmployeeIdIn(actor.orgId(), teamIds);
        } else {
            requests = leaveRequestRepository.findByOrgIdAndEmployeeId(actor.orgId(), actor.employeeId());
        }
        return requests.stream().map(LeaveRequestResponse::from).toList();
    }

    // Always returns only the authenticated employee's own leaves
    public List<LeaveRequestResponse> myLeaves(AuthenticatedUser actor) {
        return leaveRequestRepository
                .findByOrgIdAndEmployeeId(actor.orgId(), actor.employeeId())
                .stream().map(LeaveRequestResponse::from).toList();
    }

    // Manager: team's pending leaves for approval
    public List<LeaveRequestResponse> teamLeaves(AuthenticatedUser actor, String status) {
        List<Long> teamIds = employeeRepository
                .findByOrgIdAndManagerId(actor.orgId(), actor.employeeId())
                .stream().map(e -> e.getId()).toList();
        return leaveRequestRepository.findByOrgIdAndEmployeeIdIn(actor.orgId(), teamIds)
                .stream()
                .filter(r -> status == null || r.getStatus().name().equalsIgnoreCase(status))
                .map(LeaveRequestResponse::from).toList();
    }

    // HR: all org leaves — employees on leave TODAY
    public List<LeaveRequestResponse> onLeaveToday(AuthenticatedUser actor) {
        java.time.LocalDate today = java.time.LocalDate.now();
        return leaveRequestRepository.findByOrgId(actor.orgId()).stream()
                .filter(r -> r.getStatus() == LeaveRequest.LeaveStatus.APPROVED
                        && !r.getStartDate().isAfter(today)
                        && !r.getEndDate().isBefore(today))
                .map(LeaveRequestResponse::from).toList();
    }

    // HR: all org leaves with optional status filter
    public List<LeaveRequestResponse> allOrgLeaves(AuthenticatedUser actor, String status) {
        return leaveRequestRepository.findByOrgId(actor.orgId()).stream()
                .filter(r -> status == null || r.getStatus().name().equalsIgnoreCase(status))
                .map(LeaveRequestResponse::from).toList();
    }

    public LeaveRequestResponse getById(Long id, AuthenticatedUser actor) {
        LeaveRequest req = leaveRequestRepository.findByIdAndOrgId(id, actor.orgId())
                .orElseThrow(() -> new EntityNotFoundException("LeaveRequest", id));
        return LeaveRequestResponse.from(req);
    }

    @Transactional
    public LeaveRequestResponse approve(Long id, AuthenticatedUser actor, String reason) {
        LeaveRequest req = getAndValidatePending(id, actor.orgId());
        req.setStatus(LeaveRequest.LeaveStatus.APPROVED);
        req.setDecidedBy(actor.employeeId());
        req.setDecidedAt(LocalDateTime.now());

        leaveBalanceRepository.findByOrgIdAndEmployeeIdAndLeaveTypeIdAndYear(
                actor.orgId(), req.getEmployeeId(), req.getLeaveTypeId(), req.getStartDate().getYear())
                .ifPresent(b -> {
                    b.setUsed(b.getUsed() + req.getDays());
                    leaveBalanceRepository.save(b);
                });

        LeaveRequest saved = leaveRequestRepository.save(req);
        auditLogService.log(actor.orgId(), actor.employeeId(), "APPROVE_LEAVE",
                req.getEmployeeId(), null, AuditLog.Outcome.ALLOWED, reason);
        notificationService.notify(
                req.getEmployeeId(), actor.orgId(),
                "LEAVE_APPROVED",
                "Leave Approved",
                "Your leave from " + req.getStartDate() + " to " + req.getEndDate() + " has been approved.");
        return LeaveRequestResponse.from(saved);
    }

    @Transactional
    public LeaveRequestResponse reject(Long id, AuthenticatedUser actor, String reason) {
        LeaveRequest req = getAndValidatePending(id, actor.orgId());
        req.setStatus(LeaveRequest.LeaveStatus.REJECTED);
        req.setDecidedBy(actor.employeeId());
        req.setDecidedAt(LocalDateTime.now());
        LeaveRequest saved = leaveRequestRepository.save(req);
        auditLogService.log(actor.orgId(), actor.employeeId(), "REJECT_LEAVE",
                req.getEmployeeId(), null, AuditLog.Outcome.ALLOWED, reason);
        notificationService.notify(
                req.getEmployeeId(), actor.orgId(),
                "LEAVE_REJECTED",
                "Leave Rejected",
                "Your leave request from " + req.getStartDate() + " to " + req.getEndDate() + " was not approved."
                        + (reason != null && !reason.isBlank() ? " Reason: " + reason : ""));
        return LeaveRequestResponse.from(saved);
    }

    @Transactional
    public LeaveRequestResponse cancel(Long id, AuthenticatedUser actor) {
        LeaveRequest req = leaveRequestRepository.findByIdAndOrgId(id, actor.orgId())
                .orElseThrow(() -> new EntityNotFoundException("LeaveRequest", id));
        if (req.getStatus() == LeaveRequest.LeaveStatus.APPROVED) {
            leaveBalanceRepository.findByOrgIdAndEmployeeIdAndLeaveTypeIdAndYear(
                    actor.orgId(), req.getEmployeeId(), req.getLeaveTypeId(), req.getStartDate().getYear())
                    .ifPresent(b -> {
                        b.setUsed(Math.max(0, b.getUsed() - req.getDays()));
                        leaveBalanceRepository.save(b);
                    });
        }
        req.setStatus(LeaveRequest.LeaveStatus.CANCELLED);
        LeaveRequest saved = leaveRequestRepository.save(req);
        auditLogService.log(actor.orgId(), actor.employeeId(), "CANCEL_LEAVE",
                req.getEmployeeId(), null, AuditLog.Outcome.ALLOWED, null);
        return LeaveRequestResponse.from(saved);
    }

    public List<LeaveBalance> myBalances(AuthenticatedUser actor) {
        return leaveBalanceRepository.findByOrgIdAndEmployeeIdAndYear(
                actor.orgId(), actor.employeeId(), java.time.LocalDate.now().getYear());
    }

    public List<LeaveBalanceSummary> myBalanceSummary(AuthenticatedUser actor) {
        int year = java.time.LocalDate.now().getYear();
        List<LeaveBalance> balances = leaveBalanceRepository
                .findByOrgIdAndEmployeeIdAndYear(actor.orgId(), actor.employeeId(), year);
        List<LeaveType> types = leaveTypeRepository.findByOrgId(actor.orgId());

        // Auto-create balances if missing (newly onboarded employee edge case)
        if (balances.isEmpty()) {
            leaveSetupService.setupLeaveBalances(actor.orgId(), actor.employeeId());
            balances = leaveBalanceRepository
                    .findByOrgIdAndEmployeeIdAndYear(actor.orgId(), actor.employeeId(), year);
        }

        return balances.stream()
                .flatMap(b -> types.stream()
                        .filter(t -> t.getId().equals(b.getLeaveTypeId()))
                        .map(t -> LeaveBalanceSummary.from(b, t)))
                .toList();
    }

    /** Returns upcoming/active leaves of the user's team members (all roles). */
    public List<LeaveRequestResponse> colleagueLeaves(AuthenticatedUser actor) {
        java.time.LocalDate today = java.time.LocalDate.now();
        try {
            if ("HR_ADMIN".equals(actor.roleName())) {
                return leaveRequestRepository.findByOrgId(actor.orgId()).stream()
                        .filter(r -> (r.getStatus() == LeaveRequest.LeaveStatus.APPROVED
                                || r.getStatus() == LeaveRequest.LeaveStatus.PENDING)
                                && r.getEndDate() != null && !r.getEndDate().isBefore(today))
                        .map(LeaveRequestResponse::from)
                        .sorted(java.util.Comparator.comparing(LeaveRequestResponse::startDate))
                        .toList();
            }

            List<Long> colleagueIds;
            if ("MANAGER".equals(actor.roleName())) {
                colleagueIds = employeeRepository
                        .findByOrgIdAndManagerId(actor.orgId(), actor.employeeId())
                        .stream().map(e -> e.getId()).collect(java.util.stream.Collectors.toList());
            } else {
                var selfOpt = employeeRepository.findByIdAndOrgId(actor.employeeId(), actor.orgId());
                if (selfOpt.isEmpty()) return List.of();
                Long managerId = selfOpt.get().getManagerId();
                if (managerId == null) return List.of();
                var siblingIds = employeeRepository
                        .findByOrgIdAndManagerId(actor.orgId(), managerId)
                        .stream().map(e -> e.getId())
                        .filter(id -> !id.equals(actor.employeeId()))
                        .collect(java.util.stream.Collectors.toList());
                siblingIds.add(managerId);
                colleagueIds = siblingIds;
            }

            if (colleagueIds.isEmpty()) return List.of();

            return leaveRequestRepository.findByOrgIdAndEmployeeIdIn(actor.orgId(), colleagueIds)
                    .stream()
                    .filter(r -> (r.getStatus() == LeaveRequest.LeaveStatus.APPROVED
                            || r.getStatus() == LeaveRequest.LeaveStatus.PENDING)
                            && r.getEndDate() != null && !r.getEndDate().isBefore(today))
                    .map(LeaveRequestResponse::from)
                    .sorted(java.util.Comparator.comparing(LeaveRequestResponse::startDate))
                    .toList();
        } catch (Exception e) {
            return List.of();
        }
    }

    private LeaveRequest getAndValidatePending(Long id, Long orgId) {
        LeaveRequest req = leaveRequestRepository.findByIdAndOrgId(id, orgId)
                .orElseThrow(() -> new EntityNotFoundException("LeaveRequest", id));
        if (req.getStatus() != LeaveRequest.LeaveStatus.PENDING) {
            throw new IllegalArgumentException("Leave request is not in PENDING state");
        }
        return req;
    }

    private int countWorkingDays(ApplyLeaveCommand cmd, Long orgId) {
        var holidays = holidayRepository.findDatesByOrgIdAndDateBetween(
                orgId, cmd.startDate(), cmd.endDate());
        return (int) cmd.startDate().datesUntil(cmd.endDate().plusDays(1))
                .filter(d -> d.getDayOfWeek().getValue() < 6 && !holidays.contains(d))
                .count();
    }
}
