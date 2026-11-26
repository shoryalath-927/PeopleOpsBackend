package com.peopleops.auth;

public record LoginResponse(
        String token,
        Long employeeId,
        Long orgId,
        String name,
        String email,
        String roleName
) {}
