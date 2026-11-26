package com.peopleops.employee;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public record CreateEmployeeRequest(
        @NotBlank String empCode,
        @NotBlank String name,
        @Email @NotBlank String email,
        @NotBlank String password,
        @NotNull Long roleId,
        String department,
        Long managerId,
        @NotNull LocalDate joiningDate,
        LocalDate probationEndDate
) {}
