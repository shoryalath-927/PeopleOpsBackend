/**
 * Placeholder package for the AI conversational agent (Member 4).
 *
 * <p>The agent will:
 * <ul>
 *   <li>Expose a chat endpoint (REST or WebSocket) for natural-language HR queries</li>
 *   <li>Call {@link com.peopleops.guard.PolicyGuard} before any state-changing action</li>
 *   <li>Answer HR policy questions via RAG ({@link com.peopleops.policydoc})</li>
 *   <li>Delegate transactional operations to {@code LeaveService}, {@code AttendanceService}</li>
 *   <li>Use Groq (OpenAI-compatible) for the LLM and Ollama nomic-embed-text for embeddings</li>
 * </ul>
 *
 * <p>The {@code source} column in {@code audit_log} distinguishes API vs AGENT actions —
 * pass {@link com.peopleops.audit.AuditLog.Source#AGENT} when submitting audit rows from here.
 */
package com.peopleops.agent;
