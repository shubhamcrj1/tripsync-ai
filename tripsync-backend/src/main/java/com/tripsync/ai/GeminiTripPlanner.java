package com.tripsync.ai;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Component
public class GeminiTripPlanner implements AiTripPlanner {

    private final String apiKey;
    private final String model;
    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final MockSmartTripPlanner fallback;

    public GeminiTripPlanner(
            @Value("${tripsync.ai.gemini.api-key:}") String apiKey,
            @Value("${tripsync.ai.gemini.model:gemini-4-hydrogen}") String model,
            @Value("${tripsync.ai.gemini.base-url:https://generativelanguage.googleapis.com/v1beta}") String baseUrl,
            ObjectMapper objectMapper,
            MockSmartTripPlanner fallback
    ) {
        this.apiKey = apiKey;
        this.model = model;
        this.objectMapper = objectMapper;
        this.fallback = fallback;
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(java.time.Duration.ofSeconds(5));
        factory.setReadTimeout(java.time.Duration.ofSeconds(45));
        this.restClient = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    public boolean isAvailable() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public String getProviderName() {
        return "gemini-" + model;
    }

    @Override
    public GeoPoint resolveDestinationCoords(String destination) {
        return fallback.resolveDestinationCoords(destination);
    }

    @Override
    public List<PlannedActivity> generateItinerary(
            String destination, int days, double budgetInr, String pace, String interests, boolean rainyDayMode,
            java.time.LocalDate startDate, List<String> selectedHubs) {
        if (!isAvailable()) {
            return fallback.generateItinerary(destination, days, budgetInr, pace, interests, rainyDayMode, startDate, selectedHubs);
        }
        String hubsNote = (selectedHubs != null && !selectedHubs.isEmpty())
                ? "Distribute days logically across these opted-in places/hubs: " + String.join(", ", selectedHubs) + "."
                : "";
        String dateNote = startDate != null
                ? "Travel dates start on " + startDate + " for " + days + " days."
                : days + " days.";
        String prompt = """
                Return ONLY a valid JSON array of travel activities for %s (%s, remaining food & activity budget excluding hotels: INR %.0f, pace %s, interests: %s, rainyDayMode=%s). %s
                Use real, famous landmarks, viewpoints, neighborhoods, and budget-appropriate restaurants in each hub of %s with accurate latitude and longitude.
                Include at least one FOOD restaurant/cafe stop per day whose estimatedCostInr matches the remaining budget tier.
                Each object must have: dayNumber (int 1..%d), timeSlot (MORNING|AFTERNOON|EVENING), title (specific real place or restaurant name), description,
                category (CULTURE|FOOD|NATURE|ADVENTURE|INDOOR), latitude (double), longitude (double),
                estimatedCostInr (double), indoor (boolean).
                """.formatted(destination, dateNote, budgetInr, pace, interests, rainyDayMode, hubsNote, destination, days);
        try {
            Map<String, Object> body = Map.of(
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                    "generationConfig", Map.of("responseMimeType", "application/json")
            );
            String response = restClient.post()
                    .uri("/models/{model}:generateContent", model)
                    .header("x-goog-api-key", apiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            JsonNode root = objectMapper.readTree(response);
            String raw = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
            if (raw.isBlank()) {
                throw new IllegalStateException("Empty response from Gemini generateContent");
            }
            String cleaned = raw.replaceAll("(?s)^```json\\s*|```$", "").trim();
            return objectMapper.readValue(cleaned, new TypeReference<>() {});
        } catch (Exception e) {
            org.slf4j.LoggerFactory.getLogger(GeminiTripPlanner.class)
                    .warn("Gemini itinerary generation failed ({}), falling back to local planner", e.getMessage());
            return fallback.generateItinerary(destination, days, budgetInr, pace, interests, rainyDayMode, startDate, selectedHubs);
        }
    }
}
