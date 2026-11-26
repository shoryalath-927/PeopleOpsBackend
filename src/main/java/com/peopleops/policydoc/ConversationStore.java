package com.peopleops.policydoc;

import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class ConversationStore {

    private final Map<String, ConversationSession> sessions = new ConcurrentHashMap<>();

    public ConversationSession getOrCreate(String sessionId) {
        if (sessionId == null || sessionId.isBlank()) {
            // No id provided (should not happen — client always sends one) → generate a fresh one
            String id = UUID.randomUUID().toString();
            sessions.put(id, new ConversationSession(id));
            return sessions.get(id);
        }
        // Session may not be in memory (backend restart / page reload) but its id is valid → reuse it
        return sessions.computeIfAbsent(sessionId, ConversationSession::new);
    }

    public void remove(String sessionId) {
        sessions.remove(sessionId);
    }
}
