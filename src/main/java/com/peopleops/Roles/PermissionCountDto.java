package com.peopleops.Roles;

public record PermissionCountDto(
        int read,
        int write,
        int noAccess
) {}

