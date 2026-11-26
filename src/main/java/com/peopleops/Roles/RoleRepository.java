package com.peopleops.Roles;


import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RoleRepository extends JpaRepository<Role, Long> {
    Optional<Role> findByRoleName(String roleName);

    @Query("SELECT COUNT(e) FROM Employee e WHERE e.role.id = :roleId")
    Integer countUsersByRole(@Param("roleId") long roleId);

    boolean existsByRoleName(String roleName);


}