package com.tripsync.dto;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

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
            @Min(1) @Max(14) Integer days,
            LocalDate startDate,
            LocalDate endDate,
            @Positive double budgetInr,
            @NotBlank String pace,
            String interests,
            List<String> selectedHubs,
            Double stayBudgetShare
    ) {}

    public record NearbyPlaceOption(
            String name,
            String region,
            String category,
            String highlight,
            Double distanceKm,
            String driveTimeNote,
            double latitude,
            double longitude,
            boolean recommended
    ) {}

    public record DestinationExploreResponse(
            String query,
            String resolvedName,
            double latitude,
            double longitude,
            List<NearbyPlaceOption> popularNearbyPlaces,
            String source
    ) {}

    public record ReplanRequest(
            @Positive Double newBudgetInr,
            String newPace,
            boolean rainyDayFallback,
            List<String> selectedHubs
    ) {}

    public record ReplanDiffItemDto(
            int dayNumber,
            String timeSlot,
            String title,
            String category,
            double estimatedCostInr,
            boolean indoor
    ) {}

    public record TripStayDto(
            Long id,
            int dayNumber,
            LocalDate stayDate,
            LocalDate checkOutDate,
            String hubName,
            String hotelName,
            String address,
            String starTier,
            double nightlyRateInr,
            double rating,
            String amenities,
            Double latitude,
            Double longitude,
            String bookingUrl,
            String pricingNotes,
            String source,
            boolean locked
    ) {}

    public record HotelOptionDto(
            String hotelName,
            String hubName,
            String address,
            String starTier,
            double nightlyRateInr,
            double rating,
            String amenities,
            double latitude,
            double longitude,
            String bookingUrl,
            String pricingNotes,
            String source,
            boolean withinBudget
    ) {}

    public record SelectStayRequest(
            @NotBlank String hotelName,
            @NotBlank String hubName,
            String address,
            @NotBlank String starTier,
            @Min(0) double nightlyRateInr,
            double rating,
            String amenities,
            Double latitude,
            Double longitude,
            String bookingUrl,
            String pricingNotes,
            String source
    ) {}

    public record ReplanPreviewDto(
            String reason,
            double currentCostInr,
            double proposedCostInr,
            double budgetDeltaInr,
            int keptLockedCount,
            List<ReplanDiffItemDto> removedItems,
            List<ReplanDiffItemDto> addedItems,
            double currentStayCostInr,
            double proposedStayCostInr,
            List<TripStayDto> proposedStays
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
            boolean indoor,
            Integer durationMinutes,
            String notes
    ) {}

    public record UpdateItemRequest(
            @Min(1) @Max(14) Integer dayNumber,
            String timeSlot,
            Integer sortOrder,
            String title,
            String description,
            String category,
            @Min(0) Double estimatedCostInr,
            Boolean indoor,
            Integer durationMinutes,
            String notes
    ) {}

    public record AddExpenseRequest(
            @NotBlank String description,
            @Positive double amountInr,
            @NotBlank String idempotencyKey,
            String category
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
            int sortOrder,
            int durationMinutes,
            String notes,
            Long version
    ) {}

    public record ExpenseDto(
            Long id,
            String paidByName,
            String paidByEmail,
            String description,
            double amountInr,
            String category,
            boolean settled,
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

    public record DayRouteMetricDto(
            int dayNumber,
            double distanceKm,
            int estimatedTravelMinutes,
            int stopCount
    ) {}

    public record RouteOptimizeResponse(
            int dayNumber,
            double beforeKm,
            double afterKm,
            double savedKm,
            TripDetailDto trip
    ) {}

    public record ActivityLogDto(
            Long id,
            String actorName,
            String actionType,
            String message,
            Instant createdAt
    ) {}

    public record TripEventDto(
            String type,
            Long tripId,
            String actorName,
            String message,
            Instant timestamp
    ) {}

    public record TripDetailDto(
            Long id,
            String title,
            String destination,
            Double latitude,
            Double longitude,
            int days,
            LocalDate startDate,
            LocalDate endDate,
            List<String> selectedHubs,
            double budgetInr,
            double totalEstimatedCostInr,
            double totalActivityCostInr,
            double totalStayCostInr,
            double totalSpentInr,
            String pace,
            String interests,
            String aiProviderUsed,
            String createdByName,
            String shareCode,
            Long version,
            List<ItineraryItemDto> items,
            List<TripStayDto> stays,
            List<ExpenseDto> expenses,
            List<SettlementDto> settlements,
            Map<String, Double> categoryTotals,
            List<WeatherDayDto> weather,
            List<DayRouteMetricDto> dayRoutes,
            List<ActivityLogDto> recentActivity
    ) {}
}
