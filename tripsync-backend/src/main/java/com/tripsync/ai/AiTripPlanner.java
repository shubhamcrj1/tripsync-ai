package com.tripsync.ai;

import java.time.LocalDate;
import java.util.List;

public interface AiTripPlanner {

    record PlannedActivity(
            int dayNumber,
            String timeSlot,
            String title,
            String description,
            String category,
            double latitude,
            double longitude,
            double estimatedCostInr,
            boolean indoor
    ) {}

    record GeoPoint(double latitude, double longitude) {}

    String getProviderName();

    GeoPoint resolveDestinationCoords(String destination);

    default List<PlannedActivity> generateItinerary(
            String destination,
            int days,
            double budgetInr,
            String pace,
            String interests,
            boolean rainyDayMode
    ) {
        return generateItinerary(destination, days, budgetInr, pace, interests, rainyDayMode, LocalDate.now().plusDays(7), List.of());
    }

    List<PlannedActivity> generateItinerary(
            String destination,
            int days,
            double budgetInr,
            String pace,
            String interests,
            boolean rainyDayMode,
            LocalDate startDate,
            List<String> selectedHubs
    );
}
