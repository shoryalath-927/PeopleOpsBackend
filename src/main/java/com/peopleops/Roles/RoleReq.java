package com.peopleops.Roles;

import java.util.List;

public record RoleReq(
        Long roleId,
        String roleName,
        String description,
        Long userId,
        List<ModulePrivilegeDto> modulePrivileges
) {}
