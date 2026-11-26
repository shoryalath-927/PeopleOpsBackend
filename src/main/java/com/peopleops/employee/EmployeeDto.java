package com.peopleops.employee;

import com.peopleops.org.Organization;

import java.time.LocalDateTime;

public record EmployeeDto(
        Long id ,
        String name,
        String email,
        String role,
        Long roleId,
        LocalDateTime createdAt,
        Boolean emailVerified,
        LocalDateTime emailVerifiedAt,
        Boolean enabled,
        LocalDateTime lastLoginAt,
        Organization companyName,
        String profileImageUrl

) {
}
