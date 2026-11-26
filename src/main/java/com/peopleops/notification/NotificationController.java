package com.peopleops.notification;

import com.peopleops.config.ApiResponse;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    /** Unread notifications for the authenticated user. */
    @GetMapping
    public ResponseEntity<ApiResponse<List<NotificationService.NotificationDto>>> getUnread(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(notificationService.getUnread(user.employeeId())));
    }

    /** Mark all notifications as read (called after the client has displayed them). */
    @PostMapping("/mark-all-read")
    public ResponseEntity<ApiResponse<Void>> markAllRead(
            @AuthenticationPrincipal AuthenticatedUser user) {
        notificationService.markAllRead(user.employeeId());
        return ResponseEntity.ok(ApiResponse.ok(null));
    }
}
