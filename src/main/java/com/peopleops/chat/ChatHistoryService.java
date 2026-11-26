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

    /** Creates the session record (title) if it doesn't exist yet — called before tool execution. */
    @Transactional
    public void ensureSession(String sessionId, Long employeeId, Long orgId, String firstUserMessage) {
        if (sessionId == null || sessionId.isBlank() || sessionRepo.existsById(sessionId)) return;
        String title = (firstUserMessage == null || firstUserMessage.isBlank()) ? "Chat"
                : firstUserMessage.length() > 80 ? firstUserMessage.substring(0, 80) + "…" : firstUserMessage;
        try {
            sessionRepo.save(ChatSession.builder()
                    .id(sessionId).employeeId(employeeId).orgId(orgId).title(title).build());
        } catch (Exception e) {
            log.debug("ensureSession skipped (concurrent create): {}", e.getMessage());
        }
    }

    /** Save only the user message for a turn — called once at the start of each chat() call. */
    @Transactional
    public void persistUserMessage(String sessionId, String content) {
        if (sessionId == null || content == null || content.isBlank()) return;
        try {
            messageRepo.save(ChatMessage.builder()
                    .sessionId(sessionId).role(ChatMessage.Role.user).content(content).build());
            // Touch updatedAt on the session so it rises in the history list
            sessionRepo.findById(sessionId).ifPresent(s -> sessionRepo.save(s));
        } catch (Exception e) {
            log.debug("persistUserMessage failed for {}: {}", sessionId, e.getMessage());
        }
    }

    /**
     * Persist only the assistant reply.
     * User message is saved separately via persistUserMessage() — called once per turn.
     */
    @Transactional
    public void persist(String sessionId, Long employeeId, Long orgId,
                        String userTextUnused, String assistantText) {
        if (sessionId == null || assistantText == null || assistantText.isBlank()) return;
        try {
            messageRepo.save(ChatMessage.builder()
                    .sessionId(sessionId).role(ChatMessage.Role.assistant).content(assistantText).build());
            sessionRepo.findById(sessionId).ifPresent(s -> sessionRepo.save(s));
        } catch (Exception e) {
            log.warn("Failed to persist assistant message for {}: {}", sessionId, e.getMessage());
        }
    }

    /** Last `limit` sessions for this employee — titles only (no messages, for sidebar). */
    public List<SessionDto> getHistory(Long employeeId, int limit) {
        return sessionRepo.findByEmployeeIdOrderByUpdatedAtDesc(
                employeeId, PageRequest.of(0, limit)
        ).stream()
         .map(s -> new SessionDto(s.getId(), s.getTitle(),
                 s.getUpdatedAt() != null ? s.getUpdatedAt().toString() : "", List.of()))
         .toList();
    }

    /** Full message list for a single session — used when navigating to a past chat. */
    public List<SessionDto> getHistoryWithMessages(Long employeeId, int limit) {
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

    /** All messages for a session — used to restore a past chat on navigation. */
    public List<MessageDto> getMessages(String sessionId, Long employeeId) {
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
