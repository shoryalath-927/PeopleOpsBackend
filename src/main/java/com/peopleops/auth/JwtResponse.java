package com.peopleops.auth;

import com.peopleops.employee.EmployeeDto;

import java.time.LocalDateTime;

public record JwtResponse(
        String token,
        String tokenType,
        LocalDateTime expiresAt,
        EmployeeDto emp
) {
}
