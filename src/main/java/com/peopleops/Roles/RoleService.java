package com.peopleops.Roles;

import com.peopleops.employee.EmployeeRepository;
import com.peopleops.enumFiles.Privilege;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
public class RoleService {

    private final RoleRepository roleRepository;
    private final ModuleRepository moduleRepository;
    private final EmployeeRepository employeeRepository;
    private final RoleModuleMappingRepository roleModuleMappingRepository;

    public List<RoleDto> findAll() {
        return roleRepository.findAll().stream().map(this::toDto).toList();
    }

    public RoleDto findById(Long roleId) {
        Role role = roleRepository.findById(roleId).orElseThrow(() -> notFound(roleId));
        return toDto(role);
    }

    @Transactional
    public RoleDto create(RoleReq dto) {
        if (roleRepository.existsByRoleName(dto.roleName())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Role already exists");
        }
        Role role = new Role();
        apply(role, dto);
        roleRepository.save(role);

        if (dto.modulePrivileges() != null) {
            for (ModulePrivilegeDto mpDto : dto.modulePrivileges()) {
                Module module = new Module();
                module.setId(mpDto.moduleId());
                RoleModuleMapping map = RoleModuleMapping.builder()
                        .role(role).module(module)
                        .privilege(Privilege.valueOf(mpDto.privilege()))
                        .createdAt(LocalDateTime.now()).updatedAt(LocalDateTime.now())
                        .build();
                roleModuleMappingRepository.save(map);
            }
        }
        return toDto(role);
    }

    @Transactional
    public void delete(Long roleId) {
        if (!roleRepository.existsById(roleId)) throw notFound(roleId);
        roleRepository.deleteById(roleId);
    }

    public List<RoleResponseDto> getAllRoles(Pageable pageable) {
        Page<Role> roles = roleRepository.findAll(pageable);
        return roles.getContent().stream().map(role -> new RoleResponseDto(
                role.getId(), role.getRoleName(), role.getDescription(),
                roleModuleMappingRepository.countModuleByRole(role.getId()),
                roleRepository.countUsersByRole(role.getId()),
                role.getCreatedAt(), role.isEditable()
        )).toList();
    }

    public PermissionCountDto countPrivileges(Long roleId) {
        List<Object[]> result = roleModuleMappingRepository.countPrivilegesGroupBy(roleId);
        Map<Privilege, Long> map = new EnumMap<>(Privilege.class);
        for (Privilege p : Privilege.values()) map.put(p, 0L);
        for (Object[] row : result) map.put((Privilege) row[0], (Long) row[1]);
        Long totalModules = moduleRepository.count();
        Long assigned = roleModuleMappingRepository.countAssignedModules(roleId);
        return new PermissionCountDto(
                map.get(Privilege.READ).intValue(),
                map.get(Privilege.WRITE).intValue(),
                (int)(totalModules - assigned));
    }

    public List<PermissionedModuleDto> getModulesByRoleId(Long roleId) {
        return roleModuleMappingRepository.findByRoleId(roleId).stream()
                .map(r -> new PermissionedModuleDto(r.getModule().getName(), r.getPrivilege(),
                        r.getCreatedAt(), r.getUpdatedAt())).toList();
    }

    public RolePermissionResponseDto getPermissionsByRoleId(Long roleId, Pageable pageable) {
        Role role = roleRepository.findById(roleId).orElseThrow(() -> notFound(roleId));
        return new RolePermissionResponseDto(role.getId(), role.getRoleName(),
                role.getCreatedBy() != null ? role.getCreatedBy().getName() : null,
                role.getUpdatedAt(),
                role.getUpdatedBy() != null ? role.getUpdatedBy().getName() : null,
                role.getCreatedAt(), getModulesByRoleId(roleId));
    }

    @Transactional
    public void updateRole(Long roleId, UpdateRoleRequestDto request) {
        if (!roleRepository.existsById(roleId)) throw notFound(roleId);
        roleModuleMappingRepository.deleteByRoleId(roleId);
        Role role = roleRepository.getReferenceById(roleId);
        List<RoleModuleMapping> newMappings = request.modules().stream()
                .map(m -> {
                    Module module = new Module();
                    module.setId(m.moduleId());
                    return RoleModuleMapping.builder().role(role).module(module)
                            .privilege(Privilege.valueOf(m.privilege()))
                            .createdAt(LocalDateTime.now()).updatedAt(LocalDateTime.now()).build();
                }).toList();
        roleModuleMappingRepository.saveAll(newMappings);
    }

    public List<PermissionedModuleDto> getPermissionsByEmployeeId(Long employeeId) {
        var emp = employeeRepository.findById(employeeId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found"));
        if (emp.getRole() == null) return List.of();
        return getModulesByRoleId(emp.getRole().getId());
    }

    public List<RoleController.ModuleOption> getAllModules() {
        return moduleRepository.findAll().stream()
                .map(m -> new RoleController.ModuleOption(m.getId(), m.getName()))
                .toList();
    }

    public List<RoleUserDto> getUsersForRole(Long roleId) {
        if (!roleRepository.existsById(roleId)) throw notFound(roleId);
        return employeeRepository.findByRoleId(roleId).stream()
                .map(e -> new RoleUserDto(e.getId(), e.getName(), e.getRoleName()))
                .toList();
    }

    private void apply(Role role, RoleReq dto) {
        role.setRoleName(dto.roleName());
        role.setDescription(dto.description());
        if (dto.userId() != null) {
            employeeRepository.findById(dto.userId()).ifPresent(emp -> {
                if (dto.roleId() != null && dto.roleId() > 0) role.setUpdatedBy(emp);
                else role.setCreatedBy(emp);
            });
        }
    }

    private RoleDto toDto(Role role) {
        return new RoleDto(role.getId(), role.getRoleName(), role.getDescription(), null,
                role.getCreatedBy() != null ? role.getCreatedBy().getName() : null,
                role.getUpdatedBy() != null ? role.getUpdatedBy().getName() : null,
                role.getCreatedAt(), role.getUpdatedAt());
    }

    private ResponseStatusException notFound(Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Role not found: " + id);
    }
}
