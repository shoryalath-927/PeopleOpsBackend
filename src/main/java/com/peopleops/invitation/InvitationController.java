package com.peopleops.invitation;

import com.peopleops.config.ApiResponse;
import com.peopleops.security.AuthenticatedUser;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/invitations")
@RequiredArgsConstructor
public class InvitationController {

    private final InvitationService invitationService;

    // HR sends invite
    @PostMapping
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<InvitationResponse>> send(
            @Valid @RequestBody SendInvitationRequest request,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(invitationService.sendInvitation(request, user), "Invitation sent"));
    }

    // HR views all sent invitations
    @GetMapping
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<InvitationResponse>>> list(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(invitationService.listByOrg(user.orgId())));
    }

    // HR revokes an invitation
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<Void>> revoke(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        invitationService.revokeInvitation(id, user);
        return ResponseEntity.ok(ApiResponse.ok(null, "Invitation revoked"));
    }

    // Public — employee validates token before showing onboard form
    @GetMapping("/validate")
    public ResponseEntity<ApiResponse<InvitationPreview>> validate(@RequestParam String token) {
        return ResponseEntity.ok(ApiResponse.ok(invitationService.validateToken(token)));
    }

    // Public — employee submits onboard form
    @PostMapping("/accept")
    public ResponseEntity<ApiResponse<String>> accept(
            @Valid @RequestBody AcceptInvitationRequest request) {
        String token = invitationService.acceptInvitation(request);
        return ResponseEntity.ok(ApiResponse.ok(token, "Welcome! Account created successfully."));
    }
}
