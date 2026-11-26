package com.peopleops.invitation;

import java.time.LocalDateTime;

public record InvitationPreview(
        String email,
        String orgName,
        String orgCode,
        String roleName,
        String department,
        LocalDateTime expiresAt
) {}
