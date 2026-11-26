package com.peopleops.Roles;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.peopleops.enumFiles.Privilege;

import java.time.LocalDateTime;

public record PermissionedModuleDto(
        String modulename,
        @JsonProperty("privilege") Privilege Privilege,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {
}
