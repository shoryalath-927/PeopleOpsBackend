package com.peopleops.auth;

import com.peopleops.Roles.Role;
import com.peopleops.Roles.RoleRepository;
import com.peopleops.UserAuth.UserAuth;
import com.peopleops.UserAuth.UserAuthRepository;
import com.peopleops.employee.Employee;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.leave.LeaveSetupService;
import com.peopleops.org.Organization;
import com.peopleops.org.OrganizationRepository;
import com.peopleops.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

    private final EmployeeRepository employeeRepository;
    private final OrganizationRepository organizationRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final UserAuthRepository userAuthRepository;
    private final JwtService jwtService;
    private final LeaveSetupService leaveSetupService;

    @Transactional
    public JwtResponse register(RegisterRequest request) {
        if (isBlank(request.orgName()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Organisation name is required");
        if (isBlank(request.orgCode()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Organisation code is required");
        if (isBlank(request.email()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
        if (isBlank(request.password()))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password is required");
        if (employeeRepository.existsByEmail(request.email()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already registered: " + request.email());
        if (organizationRepository.existsByCode(request.orgCode().toUpperCase()))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Organisation code already taken: " + request.orgCode());

        // Create organisation
        Organization org = Organization.builder()
                .name(request.orgName().trim())
                .code(request.orgCode().toUpperCase().trim())
                .build();
        org = organizationRepository.save(org);

        // Default role for first user = HR_ADMIN (role_id = 1)
        Role hrAdminRole = roleRepository.findByRoleName("HR_ADMIN")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Default role not found"));

        String empCode = request.orgCode().toUpperCase() + "-001";

        Employee emp = Employee.builder()
                .orgId(org.getId())
                .empCode(empCode)
                .name(request.empName() != null ? request.empName().trim() : request.email().split("@")[0])
                .email(request.email().trim().toLowerCase())
                .passwordHash(passwordEncoder.encode(request.password()))
                .role(hrAdminRole)
                .joiningDate(LocalDate.now())
                .active(true)
                .build();
        emp = employeeRepository.save(emp);

        // Auto-create default leave types for new org and balances for the first employee
        leaveSetupService.setupDefaultLeaveTypes(org.getId());
        leaveSetupService.setupLeaveBalances(org.getId(), emp.getId());

        UserAuth userAuth = UserAuth.builder()
                .userName(emp.getEmail())
                .password(emp.getPasswordHash())
                .enabled(true)
                .emp(emp)
                .build();
        userAuth = userAuthRepository.save(userAuth);

        String token = jwtService.generateToken(emp);
        return new JwtResponse(
                token,
                "Bearer",
                java.time.LocalDateTime.now().plusSeconds(86400),
                null);
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
