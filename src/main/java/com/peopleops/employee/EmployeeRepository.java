package com.peopleops.employee;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    Optional<Employee> findByEmailAndActiveTrue(String email);

    Optional<Employee> findByIdAndOrgId(Long id, Long orgId);

    boolean existsByEmail(String email);

    List<Employee> findByOrgId(Long orgId);

    List<Employee> findByOrgIdAndManagerId(Long orgId, Long managerId);

    @Query("SELECT e FROM Employee e WHERE e.role.id = :roleId")
    List<Employee> findByRoleId(@Param("roleId") Long roleId);
}
