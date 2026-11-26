package com.peopleops.policydoc;

import com.fasterxml.jackson.databind.JsonNode;
import com.peopleops.leave.*;
import com.peopleops.attendance.AttendanceRepository;
import com.peopleops.leave.HolidayRepository;
import com.peopleops.security.AuthenticatedUser;
import com.peopleops.ticket.SupportTicketService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
@Slf4j
public class ToolExecutor {

    private final LeaveService leaveService;
    private final LeaveTypeRepository leaveTypeRepository;
    private final LeaveBalanceRepository leaveBalanceRepository;
    private final LeaveRequestRepository leaveRequestRepository;
    private final HolidayRepository holidayRepository;
    private final AttendanceRepository attendanceRepository;
    private final RagService ragService;
    private final SupportTicketService ticketService;

    public static final List<String> MUTATING_TOOLS = List.of(
            "apply_leave", "cancel_leave", "approve_leave", "reject_leave",
            "checkin", "checkout", "raise_ticket", "update_ticket"
    );

    public String execute(String toolName, JsonNode args, AuthenticatedUser user) {
        try {
            return switch (toolName) {
                case "get_leave_balance" -> getLeaveBalance(user);
                case "get_my_leaves" -> getMyLeaves(args, user);
                case "get_leave_types" -> getLeaveTypes(user);
                case "apply_leave" -> applyLeave(args, user);
                case "cancel_leave" -> cancelLeave(args, user);
                case "approve_leave" -> approveLeave(args, user);
                case "reject_leave" -> rejectLeave(args, user);
                case "get_holidays" -> getHolidays(user);
                case "get_my_attendance" -> getMyAttendance(user);
                case "checkin" -> checkin(user);
                case "checkout" -> checkout(user);
                case "get_team_leaves" -> getTeamLeaves(args, user);
                case "answer_policy_question" -> answerPolicy(args, user);
                case "raise_ticket"   -> raiseTicket(args, user);
                case "get_my_tickets" -> getMyTickets(args, user);
                case "get_all_tickets" -> getAllTickets(args, user);
                case "update_ticket"  -> updateTicket(args, user);
                default -> "Unknown tool: " + toolName;
            };
        } catch (Exception e) {
            log.error("Tool {} failed: {}", toolName, e.getMessage());
            return "Error executing " + toolName + ": " + e.getMessage();
        }
    }

    // ── ticket methods ───────────────────────────────────────────────────────

    private String raiseTicket(JsonNode args, AuthenticatedUser user) {
        var req = new SupportTicketService.RaiseTicketRequest(
                args.path("subject").asText(),
                args.path("description").asText(),
                args.has("category") ? args.path("category").asText() : null,
                args.has("priority") ? args.path("priority").asText() : null);
        var t = ticketService.raise(req, user);
        return String.format("Ticket #%d raised successfully!\nSubject: %s\nCategory: %s | Priority: %s | Status: OPEN\n\nYour HR team has been notified and will respond shortly.",
                t.id(), t.subject(), t.category(), t.priority());
    }

    private String getMyTickets(JsonNode args, AuthenticatedUser user) {
        var tickets = ticketService.myTickets(user);
        if (tickets.isEmpty()) return "You have no support tickets yet.";
        var sb = new StringBuilder("| # | Subject | Category | Priority | Status |\n|---|---|---|---|---|\n");
        for (var t : tickets)
            sb.append(String.format("| #%d | %s | %s | %s | %s |\n",
                    t.id(), t.subject(), t.category(), t.priority(), t.status()));
        return sb.toString();
    }

    private String getAllTickets(JsonNode args, AuthenticatedUser user) {
        String status = args != null && args.has("status") ? args.path("status").asText() : null;
        var tickets = ticketService.orgTickets(user, status);
        if (tickets.isEmpty()) return "No tickets found" + (status != null ? " with status " + status : "") + ".";
        var sb = new StringBuilder("| # | Subject | Category | Priority | Status |\n|---|---|---|---|---|\n");
        for (var t : tickets)
            sb.append(String.format("| #%d | %s | %s | %s | %s |\n",
                    t.id(), t.subject(), t.category(), t.priority(), t.status()));
        return sb.toString();
    }

    private String updateTicket(JsonNode args, AuthenticatedUser user) {
        Long id = args.path("ticket_id").asLong();
        String status = args.path("status").asText();
        String resolution = args.has("resolution") ? args.path("resolution").asText() : null;
        var req = new SupportTicketService.UpdateTicketRequest(status, resolution);
        var t = ticketService.update(id, req, user);
        return String.format("Ticket #%d updated to %s.%s", t.id(), t.status(),
                t.resolution() != null ? " Resolution: " + t.resolution() : "");
    }

    public String buildConfirmationSummary(String toolName, JsonNode args) {
        return switch (toolName) {
            case "apply_leave" -> String.format(
                    "Apply %s leave from %s to %s. Reason: %s",
                    args.path("leave_type_code").asText(),
                    args.path("start_date").asText(),
                    args.path("end_date").asText(),
                    args.path("reason").asText("Not specified"));
            case "cancel_leave" -> "Cancel leave request #" + args.path("leave_request_id").asText();
            case "approve_leave" -> "Approve leave request #" + args.path("leave_request_id").asText();
            case "reject_leave" -> "Reject leave request #" + args.path("leave_request_id").asText() +
                    (args.has("reason") ? " — Reason: " + args.path("reason").asText() : "");
            case "checkin" -> "Mark check-in for today";
            case "checkout" -> "Mark check-out for today";
            case "raise_ticket" -> "Raise ticket: " + args.path("subject").asText();
            case "update_ticket" -> "Update ticket #" + args.path("ticket_id").asLong()
                    + " → " + args.path("status").asText();
            default -> "Execute: " + toolName;
        };
    }

    private String getLeaveBalance(AuthenticatedUser user) {
        int year = LocalDate.now().getYear();
        var balances = leaveBalanceRepository.findByOrgIdAndEmployeeIdAndYear(user.orgId(), user.employeeId(), year);
        if (balances.isEmpty()) return "No leave balances found for " + year + ".";
        var types = leaveTypeRepository.findByOrgId(user.orgId());
        return balances.stream().map(b -> {
            String typeName = types.stream().filter(t -> t.getId().equals(b.getLeaveTypeId()))
                    .findFirst().map(LeaveType::getName).orElse("Leave #" + b.getLeaveTypeId());
            return typeName + ": " + b.available() + " available (" + b.getUsed() + " used of " + b.getAllocated() + " allocated)";
        }).collect(Collectors.joining("\n"));
    }

    private String getMyLeaves(JsonNode args, AuthenticatedUser user) {
        String status = args != null && args.has("status") ? args.path("status").asText() : null;
        var leaves = leaveRequestRepository.findByOrgIdAndEmployeeId(user.orgId(), user.employeeId());
        if (status != null) {
            leaves = leaves.stream()
                    .filter(l -> l.getStatus().name().equalsIgnoreCase(status))
                    .collect(Collectors.toList());
        }
        if (leaves.isEmpty()) return "No leave requests found.";
        return leaves.stream().map(l -> String.format(
                "#%d | %s | %s to %s | %d days | %s",
                l.getId(), getLeaveTypeName(l.getLeaveTypeId(), user.orgId()),
                l.getStartDate(), l.getEndDate(), l.getDays(), l.getStatus()))
                .collect(Collectors.joining("\n"));
    }

    private String getLeaveTypes(AuthenticatedUser user) {
        var types = leaveTypeRepository.findByOrgId(user.orgId());
        if (types.isEmpty()) return "No leave types configured.";
        return types.stream().map(t -> t.getCode() + " — " + t.getName() + " (" + t.getAnnualQuota() + " days/year)")
                .collect(Collectors.joining("\n"));
    }

    private String applyLeave(JsonNode args, AuthenticatedUser user) {
        String code = args.path("leave_type_code").asText().toUpperCase();
        var leaveType = leaveTypeRepository.findByOrgId(user.orgId()).stream()
                .filter(t -> t.getCode().equals(code)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Leave type '" + code + "' not found. Use get_leave_types to see available types."));
        var cmd = new ApplyLeaveCommand(
                leaveType.getId(),
                LocalDate.parse(args.path("start_date").asText()),
                LocalDate.parse(args.path("end_date").asText()),
                args.path("reason").asText(""));
        var result = leaveService.apply(cmd, user);
        return String.format("Leave applied successfully! Request #%d | %s to %s | %d working days | Status: PENDING",
                result.id(), result.startDate(), result.endDate(), result.days());
    }

    private String cancelLeave(JsonNode args, AuthenticatedUser user) {
        Long id = args.path("leave_request_id").asLong();
        var result = leaveService.cancel(id, user);
        return "Leave request #" + id + " cancelled successfully.";
    }

    private String approveLeave(JsonNode args, AuthenticatedUser user) {
        Long id = args.path("leave_request_id").asLong();
        String reason = args.has("reason") ? args.path("reason").asText() : null;
        leaveService.approve(id, user, reason);
        return "Leave request #" + id + " approved.";
    }

    private String rejectLeave(JsonNode args, AuthenticatedUser user) {
        Long id = args.path("leave_request_id").asLong();
        String reason = args.has("reason") ? args.path("reason").asText() : null;
        leaveService.reject(id, user, reason);
        return "Leave request #" + id + " rejected.";
    }

    private String getHolidays(AuthenticatedUser user) {
        var holidays = holidayRepository.findByOrgIdOrderByDateAsc(user.orgId());
        if (holidays.isEmpty()) return "No holidays listed.";
        return holidays.stream()
                .map(h -> h.getDate() + " — " + h.getName())
                .collect(Collectors.joining("\n"));
    }

    private String getMyAttendance(AuthenticatedUser user) {
        var records = attendanceRepository.findByOrgIdAndEmployeeIdOrderByDateDesc(user.orgId(), user.employeeId());
        if (records.isEmpty()) return "No attendance records found.";
        return records.stream().limit(10).map(r -> String.format(
                "%s | %s | In: %s | Out: %s",
                r.getDate(), r.getStatus(),
                r.getCheckIn() != null ? r.getCheckIn().toLocalTime() : "-",
                r.getCheckOut() != null ? r.getCheckOut().toLocalTime() : "-"))
                .collect(Collectors.joining("\n"));
    }

    private String checkin(AuthenticatedUser user) {
        LocalDate today = LocalDate.now();
        var existing = attendanceRepository.findByOrgIdAndEmployeeIdAndDate(user.orgId(), user.employeeId(), today);
        if (existing.isPresent() && existing.get().getCheckIn() != null)
            return "You have already checked in today at " + existing.get().getCheckIn().toLocalTime();
        var record = existing.orElse(com.peopleops.attendance.AttendanceRecord.builder()
                .orgId(user.orgId()).employeeId(user.employeeId()).date(today)
                .status(com.peopleops.attendance.AttendanceRecord.AttendanceStatus.PRESENT).build());
        record.setCheckIn(LocalDateTime.now());
        attendanceRepository.save(record);
        return "Checked in at " + LocalDateTime.now().toLocalTime();
    }

    private String checkout(AuthenticatedUser user) {
        var record = attendanceRepository.findByOrgIdAndEmployeeIdAndDate(user.orgId(), user.employeeId(), LocalDate.now())
                .orElseThrow(() -> new IllegalArgumentException("No check-in found for today."));
        if (record.getCheckOut() != null) return "Already checked out today at " + record.getCheckOut().toLocalTime();
        record.setCheckOut(LocalDateTime.now());
        attendanceRepository.save(record);
        return "Checked out at " + LocalDateTime.now().toLocalTime();
    }

    private String getTeamLeaves(JsonNode args, AuthenticatedUser user) {
        String status = args != null && args.has("status") ? args.path("status").asText() : "PENDING";
        var leaves = leaveRequestRepository.findByOrgId(user.orgId()).stream()
                .filter(l -> l.getStatus().name().equalsIgnoreCase(status))
                .collect(Collectors.toList());
        if (leaves.isEmpty()) return "No " + status.toLowerCase() + " leave requests.";
        return leaves.stream().map(l -> String.format(
                "#%d | Emp #%d | %s | %s to %s | %d days",
                l.getId(), l.getEmployeeId(),
                getLeaveTypeName(l.getLeaveTypeId(), user.orgId()),
                l.getStartDate(), l.getEndDate(), l.getDays()))
                .collect(Collectors.joining("\n"));
    }

    private String answerPolicy(JsonNode args, AuthenticatedUser user) {
        String question = args.path("question").asText();
        return ragService.chat(question, user.orgId()).answer();
    }

    private String getLeaveTypeName(Long leaveTypeId, Long orgId) {
        return leaveTypeRepository.findByOrgId(orgId).stream()
                .filter(t -> t.getId().equals(leaveTypeId))
                .findFirst().map(LeaveType::getName).orElse("Leave #" + leaveTypeId);
    }
}
