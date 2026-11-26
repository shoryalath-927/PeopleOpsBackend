package com.peopleops.Roles;

import java.time.LocalDateTime;
import java.util.List;

public record RolePermissionResponseDto(
        Long roleId,
        String roleName,
        String createdBy,
        LocalDateTime updatedAt,
        String updatedBy,
        LocalDateTime createdAt,
        List<PermissionedModuleDto> data

) {
}
