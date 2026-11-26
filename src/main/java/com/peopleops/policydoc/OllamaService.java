package com.peopleops.policydoc;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@Service
@Slf4j
public class OllamaService {

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper mapper = new ObjectMapper();

    @Value("${rag.ollama.base-url}")
    private String baseUrl;

    @Value("${rag.ollama.embed-model}")
    private String embedModel;

    @Value("${rag.ollama.chat-model}")
    private String chatModel;

    public float[] embed(String text) {
        try {
            var body = Map.of("model", embedModel, "prompt", text);
            var headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            var response = restTemplate.postForObject(
                    baseUrl + "/api/embeddings",
                    new HttpEntity<>(body, headers),
                    JsonNode.class);
            if (response == null || !response.has("embedding")) throw new RuntimeException("No embedding returned");
            var arr = response.get("embedding");
            float[] result = new float[arr.size()];
            for (int i = 0; i < arr.size(); i++) result[i] = (float) arr.get(i).asDouble();
            return result;
        } catch (Exception e) {
            log.warn("Ollama embedding failed: {}", e.getMessage());
            return null;
        }
    }

    public String chat(String systemPrompt, String userMessage) {
        try {
            var body = Map.of(
                    "model", chatModel,
                    "prompt", systemPrompt + "\n\nQuestion: " + userMessage,
                    "stream", false
            );
            var headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            var response = restTemplate.postForObject(
                    baseUrl + "/api/generate",
                    new HttpEntity<>(body, headers),
                    JsonNode.class);
            if (response != null && response.has("response")) return response.get("response").asText();
            return null;
        } catch (Exception e) {
            log.warn("Ollama chat failed: {}", e.getMessage());
            return null;
        }
    }

    public boolean isAvailable() {
        try {
            restTemplate.getForObject(baseUrl + "/api/tags", String.class);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
}
