package com.peopleops.invitation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AcceptInvitationRequest(
        @NotBlank String token,
        @NotBlank String name,
        @NotBlank @Size(min = 6) String password
) {}
