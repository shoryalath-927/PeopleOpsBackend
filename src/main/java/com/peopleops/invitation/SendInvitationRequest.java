package com.peopleops.invitation;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record SendInvitationRequest(
        @Email @NotBlank String email,
        @NotNull Long roleId,
        Long managerId,
        String department
) {}
