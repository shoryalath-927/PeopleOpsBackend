package com.peopleops.employee;

import com.peopleops.config.ApiResponse;
import com.peopleops.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/employees")
@RequiredArgsConstructor
public class EmployeeController {

    private final EmployeeService employeeService;

    @GetMapping
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<List<EmployeeResponse>>> list(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(employeeService.listByOrg(user.orgId())));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<EmployeeResponse>> get(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(employeeService.getById(id, user)));
    }

    @PostMapping
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<EmployeeResponse>> create(
            @Valid @RequestBody CreateEmployeeRequest request,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(employeeService.create(request, user), "Employee created"));
    }

    @PatchMapping("/{id}/deactivate")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<EmployeeResponse>> deactivate(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(employeeService.deactivate(id, user), "Employee deactivated"));
    }

    // Org chart — full hierarchy tree
    @GetMapping("/hierarchy")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<HierarchyNode>>> hierarchy(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(employeeService.buildHierarchy(user.orgId())));
    }

    // My direct reports
    @GetMapping("/my-team")
    public ResponseEntity<ApiResponse<List<EmployeeResponse>>> myTeam(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(employeeService.myTeam(user)));
    }

    @PatchMapping("/{id}/reactivate")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<EmployeeResponse>> reactivate(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(employeeService.reactivate(id, user), "Employee reactivated"));
    }

    /** HR only: change an employee's role. Body: { "roleId": 2 } */
    @PatchMapping("/{id}/role")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<EmployeeResponse>> changeRole(
            @PathVariable Long id,
            @RequestBody java.util.Map<String, Long> body,
            @AuthenticationPrincipal AuthenticatedUser user) {
        Long roleId = body.get("roleId");
        if (roleId == null) throw new IllegalArgumentException("roleId is required");
        return ResponseEntity.ok(ApiResponse.ok(
                employeeService.changeRole(id, roleId, user), "Role updated"));
    }
}
