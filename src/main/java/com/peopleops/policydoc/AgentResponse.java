package com.peopleops.policydoc;

import java.util.List;

public record AgentResponse(
        String sessionId,
        String reply,
        boolean requiresConfirmation,
        String pendingActionSummary,
        List<String> options          // quick-reply chips shown in the UI
) {}
