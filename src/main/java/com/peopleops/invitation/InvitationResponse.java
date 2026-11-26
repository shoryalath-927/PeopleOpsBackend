package com.peopleops.invitation;

import java.time.LocalDateTime;

public record InvitationResponse(
        Long id,
        String email,
        String roleName,
        String status,
        LocalDateTime expiresAt,
        String inviteLink          // always present for PENDING — HR can share manually
) {}
