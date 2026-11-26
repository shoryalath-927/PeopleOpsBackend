package com.peopleops.policydoc;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Data
public class ConversationSession {

    private final String sessionId;
    private final List<Map<String, Object>> messages = new ArrayList<>();

    // Pending tool call awaiting user confirmation
    private PendingAction pendingAction;

    @Data
    public static class PendingAction {
        private final String toolName;
        private final JsonNode toolArgs;
        private final String summary;
        private final String toolCallId;
    }

    public void addUserMessage(String content) {
        messages.add(Map.of("role", "user", "content", content));
    }

    public void addAssistantMessage(String content) {
        messages.add(Map.of("role", "assistant", "content", content));
    }

    public void addRaw(Map<String, Object> message) {
        messages.add(message);
    }

    public boolean hasPendingAction() {
        return pendingAction != null;
    }

    public void clearPendingAction() {
        pendingAction = null;
    }

    /** No-op — options are computed fresh on each response, not stored in session. */
    public void clearLastOptions() {}
}
