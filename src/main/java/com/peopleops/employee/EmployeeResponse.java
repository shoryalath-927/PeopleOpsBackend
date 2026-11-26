package com.peopleops.employee;

import java.time.LocalDate;

public record EmployeeResponse(
        Long id,
        String empCode,
        String name,
        String email,
        String roleName,
        String department,
        Long managerId,
        LocalDate joiningDate,
        LocalDate probationEndDate,
        boolean active,
        boolean onProbation
) {
    public static EmployeeResponse from(Employee e) {
        return new EmployeeResponse(e.getId(), e.getEmpCode(), e.getName(), e.getEmail(),
                e.getRoleName(), e.getDepartment(), e.getManagerId(),
                e.getJoiningDate(), e.getProbationEndDate(), e.isActive(), e.isOnProbation());
    }
}
