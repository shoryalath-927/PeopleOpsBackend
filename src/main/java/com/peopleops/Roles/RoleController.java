package com.peopleops.Roles;


import com.peopleops.config.ApiResponse;
import com.peopleops.security.AppUserDetails;
import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/roles")
public class RoleController {

    private final RoleService roleService;

    @GetMapping
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<RoleDto>>> findAll() {
        return ResponseEntity.ok(ApiResponse.success(roleService.findAll(), "Roles fetched successfully"));
    }

    @GetMapping("/{roleId}")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<RoleDto>> findById(@PathVariable Long roleId) {
        return ResponseEntity.ok(ApiResponse.success(roleService.findById(roleId), "Role fetched successfully"));
    }

    @GetMapping("/list")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<RoleResponseDto>>> getAllRoles(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String direction
    ) {
        Sort sort = direction.equalsIgnoreCase("asc") ?
                Sort.by(sortBy).ascending() :
                Sort.by(sortBy).descending();

        Pageable pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(roleService.getAllRoles(pageable), "Roles fetched successfully"));
    }

    @PostMapping
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<RoleDto>> create(@RequestBody RoleReq dto) {
        RoleDto created = roleService.create(dto);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(created, "Role created successfully"));
    }

    @DeleteMapping("/{roleId}")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long roleId) {
        roleService.delete(roleId);
        return ResponseEntity.ok(ApiResponse.success(null, "Role deleted successfully"));
    }

    @GetMapping("/permissions/count/{roleId}")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<PermissionCountDto>> countPrivileges(@PathVariable Long roleId) {
        return ResponseEntity.ok(ApiResponse.success(roleService.countPrivileges(roleId), "Permission counts fetched successfully"));
    }

    @GetMapping("/permissions/me")
    public ResponseEntity<ApiResponse<List<PermissionedModuleDto>>> getMyPermissions(Authentication authentication) {
        AppUserDetails userDetails = (AppUserDetails) authentication.getPrincipal();
        return ResponseEntity.ok(ApiResponse.success(
                roleService.getPermissionsByEmployeeId(userDetails.getEmployee().getId()),
                "Permissions fetched successfully"));
    }

    @GetMapping("/permissions/{roleId}")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<PermissionedModuleDto>>> getModulesByRoleId(@PathVariable Long roleId) {
        return ResponseEntity.ok(ApiResponse.success(roleService.getModulesByRoleId(roleId), "Modules fetched successfully"));
    }

    @GetMapping("/permissions/edit/{roleId}")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<RolePermissionResponseDto>> getPermissionsByRoleId(
            @PathVariable Long roleId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "5") int size,
            @RequestParam(defaultValue = "id") String sortBy,
            @RequestParam(defaultValue = "asc") String direction
    ) {
        Sort sort = direction.equalsIgnoreCase("asc") ?
                Sort.by(sortBy).ascending() :
                Sort.by(sortBy).descending();

        Pageable pageable = PageRequest.of(page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(roleService.getPermissionsByRoleId(roleId, pageable), "Role permissions fetched successfully"));
    }

    @PutMapping("/update/{roleId}")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> updateRole(
            @PathVariable Long roleId,
            @RequestBody UpdateRoleRequestDto request
    ) {
        roleService.updateRole(roleId, request);
        return ResponseEntity.ok(ApiResponse.success(null, "Role updated successfully"));
    }

    @GetMapping("{roleId}/users")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<RoleUserDto>>> getUsersForRole(@PathVariable Long roleId) {
        return ResponseEntity.ok(ApiResponse.success(roleService.getUsersForRole(roleId), "Users fetched successfully"));
    }

    /** All modules — used by the permissions editor to show every module even if unassigned. */
    @GetMapping("/modules")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<ModuleOption>>> getAllModules() {
        List<ModuleOption> modules = roleService.getAllModules();
        return ResponseEntity.ok(ApiResponse.success(modules, "Modules fetched successfully"));
    }

    /** Convenience record so we don't need a separate DTO file. */
    record ModuleOption(Long id, String name) {}
}
