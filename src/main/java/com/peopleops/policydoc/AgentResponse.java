package com.peopleops.policydoc;

import java.util.List;

public record AgentResponse(
        String sessionId,
        String reply,
        boolean requiresConfirmation,
        String pendingActionSummary,
        List<String> options,         // quick-reply chips
        LeaveForm leaveForm,          // non-null → show interactive leave form in UI
        TicketForm ticketForm         // non-null → show interactive ticket form in UI
) {
    /** Interactive leave application form data returned alongside the reply. */
    public record LeaveForm(
            List<TypeOption> types,
            String prefillCode,
            String prefillStartDate,
            String prefillEndDate
    ) {}

    public record TypeOption(Long id, String code, String name, int available) {}

    /** Interactive support ticket form data returned alongside the reply. */
    public record TicketForm(
            String prefillSubject,
            String prefillDescription,
            String prefillCategory,
            String prefillPriority
    ) {}
}
