package com.peopleops.leave;

import com.peopleops.config.ApiResponse;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/leaves")
@RequiredArgsConstructor
public class LeaveController {

    private final LeaveService leaveService;

    @PostMapping("/apply")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> apply(
            @RequestBody ApplyLeaveCommand cmd,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(leaveService.apply(cmd, user), "Leave applied"));
    }

    // All roles: own leaves only
    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<LeaveRequestResponse>>> myLeaves(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.myLeaves(user)));
    }

    // Manager + HR: team's leaves (optional ?status=PENDING)
    @GetMapping("/team")
    @PreAuthorize("hasAnyRole('MANAGER','HR_ADMIN')")
    public ResponseEntity<ApiResponse<List<LeaveRequestResponse>>> teamLeaves(
            @RequestParam(required = false) String status,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.teamLeaves(user, status)));
    }

    // HR only: all org leaves (optional ?status=PENDING)
    @GetMapping("/all")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<List<LeaveRequestResponse>>> allLeaves(
            @RequestParam(required = false) String status,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.allOrgLeaves(user, status)));
    }

    // HR + Manager: who is on leave today
    @GetMapping("/on-leave-today")
    @PreAuthorize("hasAnyRole('MANAGER','HR_ADMIN')")
    public ResponseEntity<ApiResponse<List<LeaveRequestResponse>>> onLeaveToday(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.onLeaveToday(user)));
    }

    // Keep generic list (role-auto-filtered) for backward compat
    @GetMapping
    public ResponseEntity<ApiResponse<List<LeaveRequestResponse>>> list(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.list(user)));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> get(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.getById(id, user)));
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('MANAGER','HR_ADMIN')")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> approve(
            @PathVariable Long id,
            @RequestBody(required = false) DecideLeaveRequest body,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(
                leaveService.approve(id, user, body != null ? body.reason() : null), "Approved"));
    }

    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('MANAGER','HR_ADMIN')")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> reject(
            @PathVariable Long id,
            @RequestBody(required = false) DecideLeaveRequest body,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(
                leaveService.reject(id, user, body != null ? body.reason() : null), "Rejected"));
    }

    @PatchMapping("/{id}/cancel")
    public ResponseEntity<ApiResponse<LeaveRequestResponse>> cancel(
            @PathVariable Long id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.cancel(id, user), "Cancelled"));
    }

    /** All roles: colleagues / team members currently or upcoming on leave. */
    @GetMapping("/colleagues")
    public ResponseEntity<ApiResponse<List<LeaveRequestResponse>>> colleagueLeaves(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.colleagueLeaves(user)));
    }

    // Raw balances (legacy)
    @GetMapping("/balances")
    public ResponseEntity<ApiResponse<List<LeaveBalance>>> myBalances(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.myBalances(user)));
    }

    // Combined: balance + leave type name/quota in one call — use this in frontend
    @GetMapping("/balances/summary")
    public ResponseEntity<ApiResponse<List<LeaveBalanceSummary>>> myBalanceSummary(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(leaveService.myBalanceSummary(user)));
    }
}
