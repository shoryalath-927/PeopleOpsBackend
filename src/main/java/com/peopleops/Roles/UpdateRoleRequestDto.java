package com.peopleops.Roles;

import com.peopleops.Roles.ModulePrivilegeDto;

import java.util.List;

public record UpdateRoleRequestDto(
        Long roleId,
        String roleName,
        String description,
        Long updatedByUserId,
        List<ModulePrivilegeDto> modules
) {
}
