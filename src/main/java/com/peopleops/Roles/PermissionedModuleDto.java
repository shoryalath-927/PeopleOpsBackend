package com.peopleops.Roles;

import com.peopleops.enumFiles.Privilege;

import java.time.LocalDateTime;

public record PermissionedModuleDto(

        String modulename,
        Privilege Privilege,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
