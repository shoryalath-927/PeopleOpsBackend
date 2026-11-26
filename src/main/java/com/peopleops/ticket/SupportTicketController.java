package com.peopleops.ticket;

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
@RequestMapping("/api/tickets")
@RequiredArgsConstructor
public class SupportTicketController {

    private final SupportTicketService service;

    /** Any authenticated employee can raise a ticket. */
    @PostMapping
    public ResponseEntity<ApiResponse<SupportTicketService.TicketDto>> raise(
            @RequestBody SupportTicketService.RaiseTicketRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.raise(req, user), "Ticket raised"));
    }

    /** Own tickets — all roles. */
    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<SupportTicketService.TicketDto>>> my(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(service.myTickets(user)));
    }

    /** All org tickets — HR and Manager only. Optionally filtered by employeeId. */
    @GetMapping
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<List<SupportTicketService.TicketDto>>> all(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long employeeId,
            @AuthenticationPrincipal AuthenticatedUser user) {
        var tickets = service.orgTickets(user, status);
        if (employeeId != null) tickets = tickets.stream().filter(t -> employeeId.equals(t.employeeId())).toList();
        return ResponseEntity.ok(ApiResponse.ok(tickets));
    }

    /** Update status / resolution — HR and Manager only. */
    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('HR_ADMIN','MANAGER')")
    public ResponseEntity<ApiResponse<SupportTicketService.TicketDto>> update(
            @PathVariable Long id,
            @RequestBody SupportTicketService.UpdateTicketRequest req,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(service.update(id, req, user), "Ticket updated"));
    }
}
