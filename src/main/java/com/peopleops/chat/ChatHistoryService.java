package com.peopleops.chat;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ChatHistoryService {

    private final ChatSessionRepository sessionRepo;
    private final ChatMessageRepository messageRepo;

    public record MessageDto(String role, String content, String createdAt) {}
    public record SessionDto(String id, String title, String updatedAt, List<MessageDto> messages) {}

    /**
     * Persist a user+assistant exchange.
     * - Only saves the user message if it's a real user query (not a tool-call marker).
     * - Only sets the session title once (from the very first meaningful user message).
     * - Skips silent system strings like "[tool: xxx]" or single-word confirmations as titles.
     */
    @Transactional
    public void persist(String sessionId, Long employeeId, Long orgId,
                        String userText, String assistantText) {
        if (sessionId == null || sessionId.isBlank()) return;
        try {
            boolean isToolMarker = userText != null && userText.startsWith("[tool:");
            boolean exists = sessionRepo.existsById(sessionId);

            if (!exists) {
                // Pick the best title: skip tool markers and one-word confirms
                String title = isToolMarker ? "Chat" : (userText != null && userText.length() > 2 ? userText : "Chat");
                if (title.length() > 80) title = title.substring(0, 80) + "…";
                sessionRepo.save(ChatSession.builder()
                        .id(sessionId).employeeId(employeeId).orgId(orgId).title(title).build());
            } else {
                // Touch updatedAt so the session rises in the history list
                sessionRepo.findById(sessionId).ifPresent(s -> sessionRepo.save(s));
            }

            // Save user message (skip tool markers — the original user message was already saved)
            if (!isToolMarker && userText != null && !userText.isBlank()) {
                messageRepo.save(ChatMessage.builder()
                        .sessionId(sessionId).role(ChatMessage.Role.user).content(userText).build());
            }
            if (assistantText != null && !assistantText.isBlank()) {
                messageRepo.save(ChatMessage.builder()
                        .sessionId(sessionId).role(ChatMessage.Role.assistant).content(assistantText).build());
            }
        } catch (Exception e) {
            log.warn("Failed to persist chat for session {}: {}", sessionId, e.getMessage());
        }
    }

    /** Last `limit` sessions for this employee, each with its full message history. */
    public List<SessionDto> getHistory(Long employeeId, int limit) {
        return sessionRepo.findByEmployeeIdOrderByUpdatedAtDesc(
                employeeId, PageRequest.of(0, limit)
        ).stream().map(s -> {
            List<MessageDto> msgs = messageRepo.findBySessionIdOrderByCreatedAtAsc(s.getId())
                    .stream()
                    .map(m -> new MessageDto(m.getRole().name(), m.getContent(),
                            m.getCreatedAt() != null ? m.getCreatedAt().toString() : ""))
                    .toList();
            return new SessionDto(s.getId(), s.getTitle(),
                    s.getUpdatedAt() != null ? s.getUpdatedAt().toString() : "", msgs);
        }).toList();
    }

    /** Messages for a single session (for loading a past conversation). */
    public List<MessageDto> getMessages(String sessionId, Long employeeId) {
        // Verify ownership
        return sessionRepo.findById(sessionId)
                .filter(s -> s.getEmployeeId().equals(employeeId))
                .map(s -> messageRepo.findBySessionIdOrderByCreatedAtAsc(sessionId)
                        .stream()
                        .map(m -> new MessageDto(m.getRole().name(), m.getContent(),
                                m.getCreatedAt() != null ? m.getCreatedAt().toString() : ""))
                        .toList())
                .orElse(List.of());
    }
}
