package com.peopleops.policydoc;

import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class ConversationStore {

    private final Map<String, ConversationSession> sessions = new ConcurrentHashMap<>();

    public ConversationSession getOrCreate(String sessionId) {
        if (sessionId == null || !sessions.containsKey(sessionId)) {
            String id = UUID.randomUUID().toString();
            sessions.put(id, new ConversationSession(id));
            return sessions.get(id);
        }
        return sessions.get(sessionId);
    }

    public void remove(String sessionId) {
        sessions.remove(sessionId);
    }
}
