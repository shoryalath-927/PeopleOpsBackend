package com.peopleops.leave;

import com.peopleops.common.EntityNotFoundException;
import com.peopleops.config.ApiResponse;
import com.peopleops.employee.Employee;
import com.peopleops.employee.EmployeeRepository;
import com.peopleops.security.AuthenticatedUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/leave-types")
@RequiredArgsConstructor
public class LeaveTypeController {

    private final LeaveTypeRepository leaveTypeRepository;
    private final EmployeeRepository employeeRepository;

    public record CreateLeaveTypeRequest(
            @NotBlank String code,
            @NotBlank String name,
            @NotNull Integer annualQuota,
            @NotNull Integer maxConsecutiveDays,
            int carryForwardLimit,
            boolean allowedInProbation,
            Integer requiresDocumentAfterDays,
            String applicableGender
    ) {}

    /**
     * Returns leave types filtered by the caller's gender.
     * HR_ADMIN always sees all types (for policy management).
     * Employees/managers with a known gender see only types that match or have no gender restriction.
     * Employees with no gender set see all types.
     */
    @GetMapping
    public ResponseEntity<ApiResponse<List<LeaveType>>> list(
            @AuthenticationPrincipal AuthenticatedUser user) {

        List<LeaveType> all = leaveTypeRepository.findByOrgId(user.orgId());

        // HR admins see everything — they manage the policy, not apply for leave here
        if ("HR_ADMIN".equals(user.roleName())) {
            return ResponseEntity.ok(ApiResponse.ok(all));
        }

        Employee employee = employeeRepository.findByIdAndOrgId(user.employeeId(), user.orgId())
                .orElse(null);
        String gender = employee != null ? employee.getGender() : null;

        // If gender is unknown, return all types (no restriction)
        if (gender == null || gender.isBlank()) {
            return ResponseEntity.ok(ApiResponse.ok(all));
        }

        List<LeaveType> filtered = all.stream()
                .filter(lt -> lt.getApplicableGender() == null
                        || lt.getApplicableGender().equalsIgnoreCase(gender))
                .toList();

        return ResponseEntity.ok(ApiResponse.ok(filtered));
    }

    @PostMapping
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<LeaveType>> create(
            @Valid @RequestBody CreateLeaveTypeRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        if (leaveTypeRepository.existsByCodeAndOrgId(req.code(), user.orgId())) {
            throw new IllegalArgumentException("Leave type code already exists: " + req.code());
        }
        String gender = req.applicableGender() != null && !req.applicableGender().isBlank()
                ? req.applicableGender().toUpperCase() : null;
        LeaveType lt = LeaveType.builder()
                .orgId(user.orgId()).code(req.code().toUpperCase()).name(req.name())
                .annualQuota(req.annualQuota()).maxConsecutiveDays(req.maxConsecutiveDays())
                .carryForwardLimit(req.carryForwardLimit()).allowedInProbation(req.allowedInProbation())
                .requiresDocumentAfterDays(req.requiresDocumentAfterDays())
                .applicableGender(gender)
                .build();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(leaveTypeRepository.save(lt), "Leave type created"));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        leaveTypeRepository.findByIdAndOrgId(id, user.orgId())
                .orElseThrow(() -> new EntityNotFoundException("LeaveType", id));
        leaveTypeRepository.deleteById(id);
        return ResponseEntity.ok(ApiResponse.ok(null, "Deleted"));
    }
}
