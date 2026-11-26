package com.peopleops.employee;

import com.peopleops.Roles.Role;
import com.peopleops.Roles.RoleRepository;
import com.peopleops.common.EntityNotFoundException;
import com.peopleops.leave.LeaveSetupService;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class EmployeeService {

    private final EmployeeRepository employeeRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;
    private final LeaveSetupService leaveSetupService;

    public List<EmployeeResponse> listByOrg(Long orgId) {
        return employeeRepository.findByOrgId(orgId).stream()
                .map(EmployeeResponse::from).toList();
    }

    public EmployeeResponse getById(Long id, AuthenticatedUser actor) {
        Employee emp = employeeRepository.findByIdAndOrgId(id, actor.orgId())
                .orElseThrow(() -> new EntityNotFoundException("Employee", id));
        return EmployeeResponse.from(emp);
    }

    @Transactional
    public EmployeeResponse create(CreateEmployeeRequest req, AuthenticatedUser actor) {
        Role role = roleRepository.findById(req.roleId())
                .orElseThrow(() -> new EntityNotFoundException("Role", req.roleId()));
        Employee emp = Employee.builder()
                .orgId(actor.orgId())
                .empCode(req.empCode())
                .name(req.name())
                .email(req.email())
                .passwordHash(passwordEncoder.encode(req.password()))
                .role(role)
                .department(req.department())
                .managerId(req.managerId())
                .joiningDate(req.joiningDate())
                .probationEndDate(req.probationEndDate())
                .active(true)
                .build();
        Employee saved = employeeRepository.save(emp);
        leaveSetupService.setupLeaveBalances(actor.orgId(), saved.getId());
        return EmployeeResponse.from(saved);
    }

    public List<EmployeeResponse> myTeam(AuthenticatedUser actor) {
        return employeeRepository.findByOrgIdAndManagerId(actor.orgId(), actor.employeeId())
                .stream().map(EmployeeResponse::from).toList();
    }

    public List<HierarchyNode> buildHierarchy(Long orgId) {
        List<Employee> all = employeeRepository.findByOrgId(orgId);
        // Top level = no manager
        return all.stream()
                .filter(e -> e.getManagerId() == null)
                .map(e -> toNode(e, all))
                .toList();
    }

    private HierarchyNode toNode(Employee emp, List<Employee> all) {
        List<HierarchyNode> reports = all.stream()
                .filter(e -> emp.getId().equals(e.getManagerId()))
                .map(e -> toNode(e, all))
                .toList();
        return new HierarchyNode(emp.getId(), emp.getName(), emp.getEmail(),
                emp.getRoleName(), emp.getDepartment(), emp.isActive(), reports);
    }

    @Transactional
    public EmployeeResponse changeRole(Long employeeId, Long roleId, AuthenticatedUser actor) {
        Employee emp = employeeRepository.findByIdAndOrgId(employeeId, actor.orgId())
                .orElseThrow(() -> new EntityNotFoundException("Employee", employeeId));
        Role role = roleRepository.findById(roleId)
                .orElseThrow(() -> new EntityNotFoundException("Role", roleId));
        emp.setRole(role);
        return EmployeeResponse.from(employeeRepository.save(emp));
    }

    @Transactional
    public EmployeeResponse deactivate(Long id, AuthenticatedUser actor) {
        Employee emp = employeeRepository.findByIdAndOrgId(id, actor.orgId())
                .orElseThrow(() -> new EntityNotFoundException("Employee", id));
        emp.setActive(false);
        return EmployeeResponse.from(employeeRepository.save(emp));
    }

    @Transactional
    public EmployeeResponse reactivate(Long id, AuthenticatedUser actor) {
        Employee emp = employeeRepository.findByIdAndOrgId(id, actor.orgId())
                .orElseThrow(() -> new EntityNotFoundException("Employee", id));
        emp.setActive(true);
        return EmployeeResponse.from(employeeRepository.save(emp));
    }
}
