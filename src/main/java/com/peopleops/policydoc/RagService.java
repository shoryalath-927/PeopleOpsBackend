package com.peopleops.policydoc;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class RagService {

    private final PolicyDocumentRepository docRepo;
    private final PolicyChunkRepository chunkRepo;
    private final OllamaService ollama;
    private final GroqService groq;
    private final ObjectMapper mapper = new ObjectMapper();

    private static final String SYSTEM_PROMPT = """
            You are the PeopleOps Copilot for Krenai. Answer questions using ONLY the policy sections provided below.
            Be concise and cite the section number (e.g. §2.1) when relevant.
            If the answer is not in the provided sections, say "This is not covered in the policy handbook."
            Never make up information. Never discuss salary, bonuses, or stock options.

            Policy sections:
            """;

    public ChatResponse chat(String question, Long orgId) {
        // 1. Embed the question
        float[] queryEmbed = ollama.embed(question);

        List<PolicyChunk> chunks = chunkRepo.findByOrgId(orgId);
        if (chunks.isEmpty()) {
            return new ChatResponse("No policy documents have been ingested for your organisation yet.", List.of());
        }

        List<PolicyChunk> topChunks;
        if (queryEmbed != null) {
            // 2a. Vector similarity search
            topChunks = chunks.stream()
                    .filter(c -> c.getEmbedding() != null)
                    .sorted(Comparator.comparingDouble(c -> -cosineSimilarity(queryEmbed, parseEmbedding(c.getEmbedding()))))
                    .limit(4)
                    .collect(Collectors.toList());
        } else {
            // 2b. Keyword fallback when Ollama is unavailable
            String q = question.toLowerCase();
            topChunks = chunks.stream()
                    .sorted(Comparator.comparingLong((PolicyChunk c) ->
                            Arrays.stream(q.split("\\s+"))
                                    .filter(w -> w.length() > 3 && c.getContent().toLowerCase().contains(w))
                                    .count()).reversed())
                    .limit(4)
                    .collect(Collectors.toList());
        }

        // 3. Build context
        String context = topChunks.stream()
                .map(c -> (c.getSection() != null ? "[" + c.getSection() + "] " : "") + c.getContent())
                .collect(Collectors.joining("\n\n"));

        // 4. Generate answer (Ollama first, then Groq, then fallback)
        String answer = ollama.chat(SYSTEM_PROMPT + context, question);
        if (answer == null) answer = groq.chat(SYSTEM_PROMPT + context, question);
        if (answer == null) answer = buildKeywordAnswer(context, question);

        List<String> sources = topChunks.stream()
                .map(PolicyChunk::getSection)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());

        return new ChatResponse(answer, sources);
    }

    @Transactional
    public void ingestHandbook(Long orgId, Long uploadedById) {
        // Deactivate previous doc
        docRepo.findByOrgIdAndActiveTrue(orgId).ifPresent(doc -> {
            doc.setActive(false);
            docRepo.save(doc);
            chunkRepo.deleteByDocumentId(doc.getId());
        });

        PolicyDocument doc = docRepo.save(PolicyDocument.builder()
                .orgId(orgId).name("Krenai HR Policy Handbook 2026")
                .version("2026-v1").active(true).uploadedBy(uploadedById).build());

        List<Map.Entry<String, String>> chunks = getHandbookChunks();
        log.info("Ingesting {} chunks for org {}", chunks.size(), orgId);

        for (int i = 0; i < chunks.size(); i++) {
            var entry = chunks.get(i);
            String section = entry.getKey();
            String content = entry.getValue();

            float[] embed = ollama.embed(section + " " + content);
            String embedJson = null;
            if (embed != null) {
                try { embedJson = mapper.writeValueAsString(embed); } catch (Exception ignored) {}
            }

            chunkRepo.save(PolicyChunk.builder()
                    .orgId(orgId).documentId(doc.getId())
                    .section(section).page((i / 3) + 1)
                    .content(content).embedding(embedJson).build());
        }
        log.info("Ingestion complete for org {}", orgId);
    }

    private float[] parseEmbedding(String json) {
        try {
            float[] arr = mapper.readValue(json, float[].class);
            return arr;
        } catch (Exception e) { return new float[0]; }
    }

    private double cosineSimilarity(float[] a, float[] b) {
        if (a.length == 0 || b.length == 0 || a.length != b.length) return 0;
        double dot = 0, normA = 0, normB = 0;
        for (int i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            normA += a[i] * a[i];
            normB += b[i] * b[i];
        }
        return normA == 0 || normB == 0 ? 0 : dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    private String buildKeywordAnswer(String context, String question) {
        return "Based on the policy:\n\n" + context.substring(0, Math.min(context.length(), 600)) +
                "\n\n(AI generation unavailable — configure GROQ_API_KEY or start Ollama for full answers.)";
    }

    private List<Map.Entry<String, String>> getHandbookChunks() {
        List<Map.Entry<String, String>> chunks = new ArrayList<>();
        // Extracted from Krenai HR Policy Handbook 2026
        chunks.add(Map.entry("§1 About", """
                §1.1 Scope: Applies to all permanent and probationary employees from 01 Jan 2026 to 31 Dec 2026. Interns and contractors follow their contract terms.
                §1.2 Leave year: Calendar year, 01 January to 31 December.
                §1.3 Working week: Monday to Saturday are working days. Sunday is the weekly off.
                §1.4 The Copilot answers from this handbook only."""));
        chunks.add(Map.entry("§2 Leave types and balances", """
                Leave types and annual quotas:
                - Casual Leave (CL): 12 days per year. Can be taken as half day. Cannot be combined with Earned Leave.
                - Sick Leave (SL): 12 days per year. Can be taken as half day. May be followed by Earned Leave with manager approval.
                - Earned Leave (EL): 15 days per year. Full days only. Carry-forward up to 30 days.
                §2.2 Counting days: Only working days counted. Sundays and company holidays inside a leave period are not deducted.
                §2.4 No negative balance: Leave cannot exceed available balance. Pending requests count against balance.
                §2.5 Combining: Casual leave cannot be combined with earned leave in one continuous period.
                §2.6 Encashment: CL and SL cannot be encashed. Unused EL above 30 days lapses at year end."""));
        chunks.add(Map.entry("§3 Sick leave", """
                §3.1 Medical certificate required for sick leave of 3 or more consecutive days.
                §3.2 Sick leave during probation is allowed but limited to 6 days in the first 6 months.
                §3.3 Sick leave cannot be carried forward."""));
        chunks.add(Map.entry("§4 Earned leave", """
                §4.1 Earned leave accrues at 1.25 days per month (15 days/year).
                §4.2 Carry-forward: Up to 30 days can be carried to the next year. Balance above 30 lapses.
                §4.3 Notice: 1–3 days EL needs 7 calendar days' notice. 4+ days needs 14 calendar days' notice.
                §4.4 Carried-forward days are added on 01 January and used first.
                §4.5 Exit: On resignation, unused EL up to 30 days is paid in full and final settlement."""));
        chunks.add(Map.entry("§5 Applying and cancelling leave", """
                §5.1 Employees apply for their own leave only. Nobody may apply on behalf of a colleague.
                §5.2 Notice: CL needs 1 working day notice except emergency. EL notice per §4.3.
                §5.3 Approval: Manager approves or rejects within 2 working days.
                §5.4 Cancellation: Can be cancelled before the leave starts. If already started, manager must approve cancellation.
                §5.5 Rejection: Manager must give a reason. Employee may escalate to HR."""));
        chunks.add(Map.entry("§6 Holiday list 2026", """
                Company holidays for 2026:
                - 26 Jan (Mon): Republic Day
                - 04 Mar (Wed): Holi
                - 20 Mar (Fri): Eid ul-Fitr (tentative)
                - 15 Aug (Sat): Independence Day
                - 02 Oct (Fri): Gandhi Jayanti
                - 20 Oct (Tue): Dussehra
                - 08 Nov (Sun): Diwali
                - 09 Nov (Mon): Diwali / Govardhan Puja
                - 25 Dec (Fri): Christmas
                §6.2 Leave cannot be applied on a company holiday.
                §6.3 Working on a holiday earns one compensatory off, to be used within 30 days."""));
        chunks.add(Map.entry("§7 Attendance", """
                §7.1 Employees must mark check-in and check-out through the HR portal or Copilot.
                §7.2 Standard hours: 9:00 AM to 6:00 PM (9 hours including 1 hour lunch).
                §7.3 Late arrival: Arriving after 9:30 AM is marked late. 3 lates in a month = half-day deduction.
                §7.4 Early departure: Leaving before 5:30 PM without approval is an early departure.
                §7.5 Regularisation: Missed or wrong check-in can be corrected within 3 working days with manager approval. Max 3 regularisations per month.
                §7.6 Absence without leave: Absence with no leave within 7 days is unpaid. 3 consecutive unexplained absences is a disciplinary matter."""));
        chunks.add(Map.entry("§8 Work from home", """
                §8.1 Eligibility: Confirmed employees only (not on probation). Up to 2 days per week with manager approval.
                §8.2 Request: At least 1 working day in advance. Unused WFH days do not carry over.
                §8.3 Availability: Must be reachable on phone and chat during working hours while WFH.
                §8.4 Not allowed on: Mondays, client visit days, or days with mandatory in-person meetings."""));
        chunks.add(Map.entry("§9 Reimbursements", """
                Expense limits:
                - Local travel (cab/auto): ₹1,500 per day (office work outside base office only)
                - Outstation travel: AC 3-tier train or economy air (air only for journeys over 600 km)
                - Hotel stay: ₹3,500/night (₹5,000 in metro cities)
                - Food while travelling: ₹800/day (bills required above ₹300)
                - Internet for WFH: ₹500/month (confirmed employees only)
                §9.2 Claims submitted within 30 days of expense with bills. Older claims not paid.
                §9.3 Manager approves; Finance pays with next salary.
                §9.4 Not reimbursed: Alcohol, fines, personal shopping, travel for family members."""));
        chunks.add(Map.entry("§10 Conduct, probation and notice", """
                §10.1 Probation: 6 months from joining date. Manager can confirm or extend by up to 3 months in writing.
                §10.2 Notice period: 15 days during probation. 60 days after confirmation. HR may adjust against earned leave.
                §10.3 Conduct: Treat colleagues with respect, maintain data confidentiality, follow company policies.
                §10.4 Disciplinary action: Warning → written warning → suspension → termination, depending on severity."""));
        chunks.add(Map.entry("§11 Using the HR Copilot", """
                §11.1 What it can do: Answer questions from this handbook, show own leave balance and attendance, apply leave after employee confirms.
                §11.2 What it will NOT do: Apply/approve/cancel leave for another employee; show another employee's data; approve leave; answer questions not in this handbook (salary, bonus, stock options); give legal or medical advice.
                §11.3 Identity from login: The Copilot knows who you are from your login, not from chat text.
                §11.4 Confirmation: Any data-changing action (like applying leave) shows a summary and needs explicit confirmation.
                §11.5 Audit: Every action is recorded in the audit log. HR admins can view it."""));
        return chunks;
    }
}
