package com.peopleops.employee;

import java.util.List;

public record HierarchyNode(
        Long id,
        String name,
        String email,
        String roleName,
        String department,
        boolean active,
        List<HierarchyNode> reports
) {}
