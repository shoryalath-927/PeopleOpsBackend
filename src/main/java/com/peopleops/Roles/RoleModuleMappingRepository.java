package com.peopleops.Roles;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

public interface RoleModuleMappingRepository extends JpaRepository<RoleModuleMapping, Long> {


    @Query("SELECT COUNT(rmm.module.id) FROM RoleModuleMapping rmm WHERE rmm.role.id=:roleId")
    Integer countModuleByRole(@Param("roleId") long roleId);

    @Query("SELECT privilege,COUNT(rmm.privilege) FROM RoleModuleMapping rmm WHERE rmm.role.id=:roleId GROUP BY privilege ")
    List<Object[]> countPrivilegesGroupBy(@Param("roleId") Long roleId);

    @Query("SELECT COUNT(DISTINCT rmm.module) FROM RoleModuleMapping rmm WHERE rmm.role.id = :roleId")
    Long countAssignedModules(@Param("roleId") Long roleId);

    List<RoleModuleMapping> findByRoleId(Long roleId);

    @Modifying
    @Transactional
    @Query("DELETE FROM RoleModuleMapping r WHERE r.role.id = :roleId")
    void deleteByRoleId(@Param("roleId") Long roleId);
}
