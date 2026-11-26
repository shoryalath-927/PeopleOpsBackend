package com.peopleops.ticket;

import com.peopleops.common.EntityNotFoundException;
import com.peopleops.notification.NotificationService;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class SupportTicketService {

    private final SupportTicketRepository repo;
    private final NotificationService notificationService;

    public record TicketDto(
            Long id, Long employeeId, String subject, String description,
            String category, String priority, String status,
            String resolution, String createdAt, String updatedAt
    ) {
        static TicketDto from(SupportTicket t) {
            return new TicketDto(t.getId(), t.getEmployeeId(), t.getSubject(), t.getDescription(),
                    t.getCategory().name(), t.getPriority().name(), t.getStatus().name(),
                    t.getResolution(),
                    t.getCreatedAt() != null ? t.getCreatedAt().toString() : null,
                    t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : null);
        }
    }

    public record RaiseTicketRequest(String subject, String description, String category, String priority) {}
    public record UpdateTicketRequest(String status, String resolution) {}

    @Transactional
    public TicketDto raise(RaiseTicketRequest req, AuthenticatedUser actor) {
        SupportTicket.Category cat = parseCategory(req.category());
        SupportTicket.Priority pri = parsePriority(req.priority());

        SupportTicket ticket = SupportTicket.builder()
                .orgId(actor.orgId())
                .employeeId(actor.employeeId())
                .subject(req.subject())
                .description(req.description())
                .category(cat)
                .priority(pri)
                .status(SupportTicket.Status.OPEN)
                .build();
        TicketDto saved = TicketDto.from(repo.save(ticket));
        notificationService.notifyHrAdmins(
                actor.orgId(), actor.employeeId(),
                "TICKET_RAISED",
                "New Ticket #" + saved.id(),
                saved.subject() + " · " + saved.category() + " | " + saved.priority());
        notificationService.notify(
                actor.employeeId(), actor.orgId(),
                "TICKET_RAISED",
                "Ticket #" + saved.id() + " submitted",
                "Your support ticket '" + saved.subject() + "' has been submitted. HR will respond shortly.");
        return saved;
    }

    public List<TicketDto> myTickets(AuthenticatedUser actor) {
        return repo.findByOrgIdAndEmployeeIdOrderByCreatedAtDesc(actor.orgId(), actor.employeeId())
                .stream().map(TicketDto::from).toList();
    }

    public List<TicketDto> orgTickets(AuthenticatedUser actor, String status) {
        List<SupportTicket> tickets = status != null
                ? repo.findByOrgIdAndStatusOrderByCreatedAtDesc(actor.orgId(),
                        SupportTicket.Status.valueOf(status.toUpperCase()))
                : repo.findByOrgIdOrderByCreatedAtDesc(actor.orgId());
        return tickets.stream().map(TicketDto::from).toList();
    }

    @Transactional
    public TicketDto update(Long id, UpdateTicketRequest req, AuthenticatedUser actor) {
        SupportTicket ticket = repo.findById(id)
                .filter(t -> t.getOrgId().equals(actor.orgId()))
                .orElseThrow(() -> new EntityNotFoundException("Ticket", id));

        SupportTicket.Status newStatus = SupportTicket.Status.valueOf(req.status().toUpperCase());
        ticket.setStatus(newStatus);
        if (req.resolution() != null && !req.resolution().isBlank()) {
            ticket.setResolution(req.resolution());
        }
        boolean closing = newStatus == SupportTicket.Status.RESOLVED || newStatus == SupportTicket.Status.CLOSED;
        if (closing) {
            ticket.setResolvedBy(actor.employeeId());
            ticket.setResolvedAt(LocalDateTime.now());
        }
        TicketDto result = TicketDto.from(repo.save(ticket));
        if (closing && !ticket.getEmployeeId().equals(actor.employeeId())) {
            String notifType = newStatus == SupportTicket.Status.RESOLVED ? "TICKET_RESOLVED" : "TICKET_CLOSED";
            String resolution = req.resolution() != null && !req.resolution().isBlank()
                    ? " Resolution: " + req.resolution() : "";
            notificationService.notify(
                    ticket.getEmployeeId(), actor.orgId(),
                    notifType,
                    "Ticket #" + id + " " + newStatus.name().charAt(0) + newStatus.name().substring(1).toLowerCase(),
                    "Your ticket '" + ticket.getSubject() + "' has been " + newStatus.name().toLowerCase() + "." + resolution);
        }
        return result;
    }

    private SupportTicket.Category parseCategory(String s) {
        if (s == null) return SupportTicket.Category.GENERAL;
        try { return SupportTicket.Category.valueOf(s.toUpperCase()); }
        catch (Exception e) { return SupportTicket.Category.GENERAL; }
    }

    private SupportTicket.Priority parsePriority(String s) {
        if (s == null) return SupportTicket.Priority.MEDIUM;
        try { return SupportTicket.Priority.valueOf(s.toUpperCase()); }
        catch (Exception e) { return SupportTicket.Priority.MEDIUM; }
    }
}
