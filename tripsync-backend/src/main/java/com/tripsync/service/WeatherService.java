package com.tripsync.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripsync.dto.TripDtos.WeatherDayDto;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Uses the 100% free Open-Meteo API (no API key required) with graceful offline fallback.
 */
@Service
public class WeatherService {

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public WeatherService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        this.restClient = RestClient.builder().baseUrl("https://api.open-meteo.com/v1").build();
    }

    public List<WeatherDayDto> getForecast(Double lat, Double lon, int days) {
        if (lat == null || lon == null) {
            return fallbackForecast(days);
        }
        try {
            String raw = restClient.get()
                    .uri("/forecast?latitude={lat}&longitude={lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days={days}&timezone=auto",
                            lat, lon, Math.min(days, 7))
                    .retrieve()
                    .body(String.class);

            JsonNode daily = objectMapper.readTree(raw).path("daily");
            JsonNode dates = daily.path("time");
            JsonNode maxT = daily.path("temperature_2m_max");
            JsonNode minT = daily.path("temperature_2m_min");
            JsonNode precip = daily.path("precipitation_probability_max");

            List<WeatherDayDto> result = new ArrayList<>();
            for (int i = 0; i < dates.size(); i++) {
                int prob = precip.get(i).asInt(10);
                result.add(new WeatherDayDto(
                        dates.get(i).asText(),
                        maxT.get(i).asDouble(26.0),
                        minT.get(i).asDouble(18.0),
                        prob,
                        prob >= 50
                ));
            }
            return result;
        } catch (Exception e) {
            return fallbackForecast(days);
        }
    }

    private List<WeatherDayDto> fallbackForecast(int days) {
        List<WeatherDayDto> list = new ArrayList<>();
        LocalDate start = LocalDate.now();
        for (int i = 0; i < Math.min(days, 7); i++) {
            int prob = (i == 1) ? 65 : 15;
            list.add(new WeatherDayDto(
                    start.plusDays(i).toString(),
                    25.0 + (i % 3),
                    17.0 + (i % 2),
                    prob,
                    prob >= 50
            ));
        }
        return list;
    }
}
