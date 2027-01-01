package com.tripsync.ai;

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

    List<PlannedActivity> generateItinerary(
            String destination,
            int days,
            double budgetInr,
            String pace,
            String interests,
            boolean rainyDayMode
    );
}
