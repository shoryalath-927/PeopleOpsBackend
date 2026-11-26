package com.peopleops.policydoc;

import com.peopleops.chat.ChatHistoryService;
import com.peopleops.config.ApiResponse;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {

    private final RagService ragService;
    private final AgentService agentService;
    private final ChatHistoryService historyService;

    public record ChatRequest(String question) {}

    // ── Q&A only (policy questions) ───────────────────────────────────────────
    @PostMapping("/policy")
    public ResponseEntity<ApiResponse<ChatResponse>> policy(
            @RequestBody ChatRequest request,
            @AuthenticationPrincipal AuthenticatedUser user) {
        ChatResponse response = ragService.chat(request.question(), user.orgId());
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    // ── Agentic chatbot (apply leave, check balance, approve, etc.) ───────────
    @PostMapping
    public ResponseEntity<ApiResponse<AgentResponse>> chat(
            @RequestBody AgentRequest request,
            @AuthenticationPrincipal AuthenticatedUser user) {
        AgentResponse response = agentService.chat(request, user);
        return ResponseEntity.ok(ApiResponse.ok(response));
    }

    /** Last 3 sessions for the current user, each with full message history. */
    @GetMapping("/history")
    public ResponseEntity<ApiResponse<List<ChatHistoryService.SessionDto>>> history(
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(historyService.getHistory(user.employeeId(), 3)));
    }

    /** Load messages for a specific past session (for page-refresh recovery). */
    @GetMapping("/sessions/{sessionId}")
    public ResponseEntity<ApiResponse<List<ChatHistoryService.MessageDto>>> sessionMessages(
            @PathVariable String sessionId,
            @AuthenticationPrincipal AuthenticatedUser user) {
        return ResponseEntity.ok(ApiResponse.ok(historyService.getMessages(sessionId, user.employeeId())));
    }

    @PostMapping("/ingest")
    @PreAuthorize("hasRole('HR_ADMIN')")
    public ResponseEntity<ApiResponse<String>> ingest(
            @AuthenticationPrincipal AuthenticatedUser user) {
        ragService.ingestHandbook(user.orgId(), user.employeeId());
        return ResponseEntity.ok(ApiResponse.ok("Policy handbook ingested successfully"));
    }
}
