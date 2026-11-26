package com.peopleops.security;

import java.util.List;

public record AuthenticatedUser(
        Long employeeId,
        Long orgId,
        String email,
        Long roleId,
        String roleName,
        List<String> permissions   // e.g. ["LEAVE_REQUESTS:WRITE", "EMPLOYEES:READ"]
) {
    public boolean can(String module, String privilege) {
        if (permissions == null) return false;
        return permissions.contains(module + ":" + privilege)
                || permissions.contains(module + ":WRITE"); // WRITE implies READ
    }

    public boolean canWrite(String module) { return can(module, "WRITE"); }
    public boolean canRead(String module)  { return can(module, "READ");  }
}
