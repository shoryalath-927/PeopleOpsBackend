package com.peopleops.Roles;


import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;


public record RoleDto(
        Long roleId,
        String roleName,
        String description,
        List<ModulePrivilegeDto> modulePrivileges,
        String createdBy,
        String updatedBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
