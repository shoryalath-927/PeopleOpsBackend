package com.peopleops.mcp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.peopleops.policydoc.ToolExecutor;
import com.peopleops.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * MCP (Model Context Protocol) HTTP transport endpoint.
 *
 * Implements the Streamable HTTP transport for MCP protocol version 2024-11-05.
 * External agents (e.g. Claude Desktop) connect here using a Bearer JWT token
 * and can discover + call the leave/attendance tools.
 *
 * POST /api/mcp  — JSON-RPC 2.0 request/response
 */
@RestController
@RequestMapping("/api/mcp")
@RequiredArgsConstructor
@Slf4j
public class McpController {

    private final ToolExecutor toolExecutor;
    private final ObjectMapper mapper = new ObjectMapper();

    private static final String PROTOCOL_VERSION = "2024-11-05";
    private static final String SERVER_NAME = "PeopleOps Copilot";
    private static final String SERVER_VERSION = "1.0.0";

    @PostMapping
    public ResponseEntity<JsonNode> handle(
            @RequestBody JsonNode request,
            @AuthenticationPrincipal AuthenticatedUser user) {

        String method = request.path("method").asText();
        JsonNode id = request.has("id") ? request.get("id") : null;

        log.debug("MCP request: method={} from employee={}", method, user != null ? user.employeeId() : "anon");

        try {
            JsonNode result = switch (method) {
                case "initialize" -> handleInitialize();
                case "notifications/initialized" -> null; // notification — no response body
                case "tools/list" -> handleToolsList(user);
                case "tools/call" -> handleToolCall(request.path("params"), user);
                case "ping" -> mapper.createObjectNode();
                default -> throw new McpException(-32601, "Method not found: " + method);
            };

            if (result == null) {
                // notifications get an empty 200
                return ResponseEntity.ok(mapper.createObjectNode());
            }
            return ResponseEntity.ok(jsonRpcSuccess(id, result));

        } catch (McpException e) {
            return ResponseEntity.ok(jsonRpcError(id, e.code, e.getMessage()));
        } catch (Exception e) {
            log.error("MCP error: {}", e.getMessage());
            return ResponseEntity.ok(jsonRpcError(id, -32603, "Internal error: " + e.getMessage()));
        }
    }

    // ── handlers ──────────────────────────────────────────────────────────────

    private JsonNode handleInitialize() {
        ObjectNode caps = mapper.createObjectNode();
        caps.set("tools", mapper.createObjectNode());

        ObjectNode info = mapper.createObjectNode();
        info.put("name", SERVER_NAME);
        info.put("version", SERVER_VERSION);

        ObjectNode result = mapper.createObjectNode();
        result.put("protocolVersion", PROTOCOL_VERSION);
        result.set("capabilities", caps);
        result.set("serverInfo", info);
        return result;
    }

    private JsonNode handleToolsList(AuthenticatedUser user) throws Exception {
        List<Map<String, Object>> tools = buildToolDefinitions(user);
        ObjectNode result = mapper.createObjectNode();
        result.set("tools", mapper.valueToTree(tools));
        return result;
    }

    private JsonNode handleToolCall(JsonNode params, AuthenticatedUser user) throws Exception {
        String toolName = params.path("name").asText();
        JsonNode args = params.has("arguments") ? params.get("arguments") : mapper.createObjectNode();

        if (toolName.isBlank()) throw new McpException(-32602, "Missing tool name");

        // Mutating tools require the agent to have confirmed intent — allowed here
        // since the MCP client (e.g. Claude Desktop) already asks the user.
        String toolResult = toolExecutor.execute(toolName, args, user);

        ObjectNode content = mapper.createObjectNode();
        content.put("type", "text");
        content.put("text", toolResult);

        ObjectNode result = mapper.createObjectNode();
        result.set("content", mapper.createArrayNode().add(content));
        result.put("isError", toolResult.startsWith("Error") || toolResult.startsWith("Unknown tool"));
        return result;
    }

    // ── JSON-RPC helpers ──────────────────────────────────────────────────────

    private JsonNode jsonRpcSuccess(JsonNode id, JsonNode result) {
        ObjectNode resp = mapper.createObjectNode();
        resp.put("jsonrpc", "2.0");
        if (id != null) resp.set("id", id);
        resp.set("result", result);
        return resp;
    }

    private JsonNode jsonRpcError(JsonNode id, int code, String message) {
        ObjectNode err = mapper.createObjectNode();
        err.put("code", code);
        err.put("message", message);
        ObjectNode resp = mapper.createObjectNode();
        resp.put("jsonrpc", "2.0");
        if (id != null) resp.set("id", id);
        resp.set("error", err);
        return resp;
    }

    // ── MCP tool definitions (JSON Schema format) ─────────────────────────────

    private List<Map<String, Object>> buildToolDefinitions(AuthenticatedUser user) {
        List<Map<String, Object>> tools = new ArrayList<>();

        tools.add(tool("get_leave_balance",
                "Get the authenticated employee's leave balance for the current year.",
                props()));

        tools.add(tool("get_leave_types",
                "Get all leave types available in the organisation (codes, names, annual quotas).",
                props()));

        tools.add(tool("get_my_leaves",
                "Get the authenticated employee's leave requests.",
                props(opt("status", "string", "Filter by status: PENDING, APPROVED, REJECTED, CANCELLED. Omit for all."))));

        tools.add(tool("get_holidays",
                "Get the company holiday list for the current year and beyond.",
                props()));

        tools.add(tool("get_my_attendance",
                "Get the authenticated employee's attendance records (last 10 days).",
                props()));

        tools.add(tool("answer_policy_question",
                "Answer a question about HR policy from the company policy handbook.",
                props(req("question", "string", "The policy question to answer")),
                List.of("question")));

        tools.add(tool("apply_leave",
                "Apply for leave on behalf of the authenticated employee.",
                props(
                        req("leave_type_code", "string", "Leave type code e.g. CASUAL, SICK, EARNED, COMP_OFF"),
                        req("start_date", "string", "Start date in YYYY-MM-DD format"),
                        req("end_date", "string", "End date in YYYY-MM-DD format"),
                        opt("reason", "string", "Reason for the leave")
                ), List.of("leave_type_code", "start_date", "end_date")));

        tools.add(tool("cancel_leave",
                "Cancel a leave request submitted by the authenticated employee.",
                props(req("leave_request_id", "integer", "ID of the leave request to cancel")),
                List.of("leave_request_id")));

        tools.add(tool("checkin",
                "Mark attendance check-in for today.",
                props()));

        tools.add(tool("checkout",
                "Mark attendance check-out for today.",
                props()));

        if (user != null && ("MANAGER".equals(user.roleName()) || "HR_ADMIN".equals(user.roleName()))) {
            tools.add(tool("get_team_leaves",
                    "Get leave requests for the team or organisation. Manager sees direct reports; HR sees all.",
                    props(opt("status", "string", "Filter: PENDING, APPROVED, REJECTED. Default: PENDING"))));

            tools.add(tool("approve_leave",
                    "Approve a pending leave request (Manager/HR only).",
                    props(
                            req("leave_request_id", "integer", "Leave request ID to approve"),
                            opt("reason", "string", "Optional approval note")
                    ), List.of("leave_request_id")));

            tools.add(tool("reject_leave",
                    "Reject a pending leave request (Manager/HR only).",
                    props(
                            req("leave_request_id", "integer", "Leave request ID to reject"),
                            opt("reason", "string", "Reason for rejection")
                    ), List.of("leave_request_id")));
        }

        return tools;
    }

    private Map<String, Object> tool(String name, String description, Map<String, Object> properties) {
        return tool(name, description, properties, List.of());
    }

    private Map<String, Object> tool(String name, String description,
                                     Map<String, Object> properties, List<String> required) {
        return Map.of(
                "name", name,
                "description", description,
                "inputSchema", Map.of(
                        "type", "object",
                        "properties", properties,
                        "required", required
                )
        );
    }

    private Map<String, Object> props(Map<String, Object>... propMaps) {
        Map<String, Object> m = new LinkedHashMap<>();
        for (var p : propMaps) m.putAll(p);
        return m;
    }

    private Map<String, Object> req(String name, String type, String desc) {
        return Map.of(name, Map.of("type", type, "description", desc));
    }

    private Map<String, Object> opt(String name, String type, String desc) {
        return Map.of(name, Map.of("type", type, "description", desc));
    }

    static class McpException extends RuntimeException {
        final int code;
        McpException(int code, String message) { super(message); this.code = code; }
    }
}
