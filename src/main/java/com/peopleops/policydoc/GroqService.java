package com.peopleops.policydoc;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@Service
@Slf4j
public class GroqService {

    private final RestTemplate restTemplate = new RestTemplate();

    @Value("${rag.groq.base-url}")
    private String baseUrl;

    @Value("${rag.groq.api-key:}")
    private String apiKey;

    @Value("${rag.groq.model}")
    private String model;

    public String chat(String systemPrompt, String userMessage) {
        if (apiKey == null || apiKey.isBlank()) {
            log.warn("GROQ_API_KEY not set — cannot use Groq");
            return null;
        }
        try {
            var body = Map.of(
                    "model", model,
                    "messages", List.of(
                            Map.of("role", "system", "content", systemPrompt),
                            Map.of("role", "user", "content", userMessage)
                    ),
                    "max_tokens", 512,
                    "temperature", 0.2
            );
            var headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            headers.setBearerAuth(apiKey);
            var response = restTemplate.postForObject(
                    baseUrl + "/chat/completions",
                    new HttpEntity<>(body, headers),
                    JsonNode.class);
            if (response != null) {
                return response.path("choices").get(0).path("message").path("content").asText();
            }
            return null;
        } catch (Exception e) {
            log.warn("Groq chat failed: {}", e.getMessage());
            return null;
        }
    }
}
