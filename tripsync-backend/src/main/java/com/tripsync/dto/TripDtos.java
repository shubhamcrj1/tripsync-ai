package com.tripsync.dto;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;

public class TripDtos {
    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 6) String password,
            @NotBlank String fullName
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record AuthResponse(
            String token,
            Long userId,
            String email,
            String fullName
    ) {}

    public record CreateTripRequest(
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 160) String destination,
            @Min(1) @Max(14) int days,
            @Positive double budgetInr,
            @NotBlank String pace,
            String interests
    ) {}

    public record ReplanRequest(
            @Positive Double newBudgetInr,
            String newPace,
            boolean rainyDayFallback
    ) {}

    public record AddItemRequest(
            @Min(1) @Max(14) int dayNumber,
            @NotBlank String timeSlot,
            @NotBlank String title,
            String description,
            @NotBlank String category,
            Double latitude,
            Double longitude,
            @Min(0) double estimatedCostInr,
            boolean indoor
    ) {}

    public record AddExpenseRequest(
            @NotBlank String description,
            @Positive double amountInr,
            @NotBlank String idempotencyKey
    ) {}

    public record ItineraryItemDto(
            Long id,
            int dayNumber,
            String timeSlot,
            String title,
            String description,
            String category,
            Double latitude,
            Double longitude,
            double estimatedCostInr,
            boolean indoor,
            int voteCount,
            boolean locked,
            boolean votedByMe,
            Long version
    ) {}

    public record ExpenseDto(
            Long id,
            String paidByName,
            String paidByEmail,
            String description,
            double amountInr,
            String idempotencyKey,
            Instant createdAt
    ) {}

    public record SettlementDto(
            String fromUser,
            String toUser,
            double amountInr
    ) {}

    public record WeatherDayDto(
            String date,
            double maxTempC,
            double minTempC,
            int precipitationProb,
            boolean rainy
    ) {}

    public record TripDetailDto(
            Long id,
            String title,
            String destination,
            Double latitude,
            Double longitude,
            int days,
            double budgetInr,
            double totalEstimatedCostInr,
            String pace,
            String interests,
            String aiProviderUsed,
            String createdByName,
            Long version,
            List<ItineraryItemDto> items,
            List<ExpenseDto> expenses,
            List<SettlementDto> settlements,
            List<WeatherDayDto> weather
    ) {}
}
