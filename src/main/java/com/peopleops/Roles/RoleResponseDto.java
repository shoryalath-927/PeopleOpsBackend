package com.peopleops.Roles;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Date;

public record RoleResponseDto(
        Long roleId,
        String roleName,
        String description,
        int permissions,
        int users,
        LocalDateTime createdAt,
        Boolean isEditable

) {
}
