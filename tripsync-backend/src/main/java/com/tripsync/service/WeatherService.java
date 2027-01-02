package com.tripsync.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripsync.dto.TripDtos.WeatherDayDto;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

/**
 * Uses the 100% free Open-Meteo Forecast API (upcoming 14 days) and Open-Meteo Historical Archive API
 * (for future travel dates beyond 14 days, pulling typical seasonal weather from 1 year prior).
 */
@Service
public class WeatherService {

    private final RestClient forecastClient;
    private final RestClient archiveClient;
    private final ObjectMapper objectMapper;

    public WeatherService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(4));
        this.forecastClient = RestClient.builder().baseUrl("https://api.open-meteo.com/v1").requestFactory(factory).build();
        this.archiveClient = RestClient.builder().baseUrl("https://archive-api.open-meteo.com/v1").requestFactory(factory).build();
    }

    public List<WeatherDayDto> getForecast(Double lat, Double lon, int days) {
        return getForecast(lat, lon, LocalDate.now(), days);
    }

    public List<WeatherDayDto> getForecast(Double lat, Double lon, LocalDate startDate, int days) {
        LocalDate effectiveStart = startDate != null ? startDate : LocalDate.now();
        int count = Math.max(1, Math.min(days, 7));
        if (lat == null || lon == null) {
            return fallbackForecast(effectiveStart, count);
        }

        long daysAhead = ChronoUnit.DAYS.between(LocalDate.now(), effectiveStart);
        try {
            if (daysAhead >= 0 && daysAhead + count <= 15) {
                LocalDate end = effectiveStart.plusDays(count - 1);
                String raw = forecastClient.get()
                        .uri("/forecast?latitude={lat}&longitude={lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&start_date={s}&end_date={e}&timezone=auto",
                                lat, lon, effectiveStart.toString(), end.toString())
                        .retrieve()
                        .body(String.class);
                return parseDaily(raw, effectiveStart, true);
            } else {
                // Pull historical climate for the exact same calendar dates last year
                LocalDate histStart = effectiveStart.minusYears(1);
                LocalDate histEnd = histStart.plusDays(count - 1);
                String raw = archiveClient.get()
                        .uri("/archive?latitude={lat}&longitude={lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&start_date={s}&end_date={e}&timezone=auto",
                                lat, lon, histStart.toString(), histEnd.toString())
                        .retrieve()
                        .body(String.class);
                return parseDaily(raw, effectiveStart, false);
            }
        } catch (Exception e) {
            return fallbackForecast(effectiveStart, count);
        }
    }

    private List<WeatherDayDto> parseDaily(String raw, LocalDate displayStart, boolean hasPrecipProb) throws Exception {
        JsonNode daily = objectMapper.readTree(raw).path("daily");
        JsonNode dates = daily.path("time");
        JsonNode maxT = daily.path("temperature_2m_max");
        JsonNode minT = daily.path("temperature_2m_min");
        JsonNode precip = daily.path(hasPrecipProb ? "precipitation_probability_max" : "precipitation_sum");

        List<WeatherDayDto> result = new ArrayList<>();
        for (int i = 0; i < dates.size(); i++) {
            int prob = hasPrecipProb
                    ? precip.get(i).asInt(15)
                    : (precip.get(i).asDouble(0.0) >= 3.0 ? 65 : 15);
            result.add(new WeatherDayDto(
                    displayStart.plusDays(i).toString(),
                    maxT.get(i).asDouble(24.0),
                    minT.get(i).asDouble(16.0),
                    prob,
                    prob >= 50
            ));
        }
        return result.isEmpty() ? fallbackForecast(displayStart, 3) : result;
    }

    private List<WeatherDayDto> fallbackForecast(LocalDate start, int days) {
        List<WeatherDayDto> list = new ArrayList<>();
        for (int i = 0; i < days; i++) {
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
