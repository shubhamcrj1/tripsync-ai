package com.tripsync.ai;

import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Component
public class MockSmartTripPlanner implements AiTripPlanner {

    private static final Map<String, GeoPoint> KNOWN_COORDS = Map.ofEntries(
            Map.entry("tokyo", new GeoPoint(35.6762, 139.6503)),
            Map.entry("kyoto", new GeoPoint(35.0116, 135.7681)),
            Map.entry("goa", new GeoPoint(15.2993, 74.1240)),
            Map.entry("jaipur", new GeoPoint(26.9124, 75.7873)),
            Map.entry("udaipur", new GeoPoint(24.5854, 73.7125)),
            Map.entry("manali", new GeoPoint(32.2432, 77.1892)),
            Map.entry("shimla", new GeoPoint(31.1048, 77.1734)),
            Map.entry("rishikesh", new GeoPoint(30.0869, 78.2676)),
            Map.entry("varanasi", new GeoPoint(25.3176, 82.9739)),
            Map.entry("kochi", new GeoPoint(9.9312, 76.2673)),
            Map.entry("hyderabad", new GeoPoint(17.3850, 78.4867)),
            Map.entry("chennai", new GeoPoint(13.0827, 80.2707)),
            Map.entry("kolkata", new GeoPoint(22.5726, 88.3639)),
            Map.entry("pondicherry", new GeoPoint(11.9416, 79.8083)),
            Map.entry("darjeeling", new GeoPoint(27.0410, 88.2663)),
            Map.entry("leh", new GeoPoint(34.1526, 77.5771)),
            Map.entry("agra", new GeoPoint(27.1767, 78.0081)),
            Map.entry("amritsar", new GeoPoint(31.6340, 74.8723)),
            Map.entry("mysuru", new GeoPoint(12.2958, 76.6394)),
            Map.entry("ooty", new GeoPoint(11.4102, 76.6950)),
            Map.entry("munnar", new GeoPoint(10.0889, 77.0595)),
            Map.entry("delhi", new GeoPoint(28.6139, 77.2090)),
            Map.entry("bengaluru", new GeoPoint(12.9716, 77.5946)),
            Map.entry("bangalore", new GeoPoint(12.9716, 77.5946)),
            Map.entry("mumbai", new GeoPoint(19.0760, 72.8777)),
            Map.entry("paris", new GeoPoint(48.8566, 2.3522)),
            Map.entry("bali", new GeoPoint(-8.4095, 115.1889)),
            Map.entry("london", new GeoPoint(51.5072, -0.1276)),
            Map.entry("dubai", new GeoPoint(25.2048, 55.2708)),
            Map.entry("singapore", new GeoPoint(1.3521, 103.8198)),
            Map.entry("bangkok", new GeoPoint(13.7563, 100.5018))
    );

    @Override
    public String getProviderName() {
        return "smart-local-planner";
    }

    @Override
    public GeoPoint resolveDestinationCoords(String destination) {
        String lower = destination.toLowerCase(Locale.ROOT);
        return KNOWN_COORDS.entrySet().stream()
                .filter(e -> lower.contains(e.getKey()))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(new GeoPoint(28.6139, 77.2090)); // Default New Delhi
    }

    @Override
    public List<PlannedActivity> generateItinerary(
            String destination,
            int days,
            double budgetInr,
            String pace,
            String interests,
            boolean rainyDayMode
    ) {
        GeoPoint center = resolveDestinationCoords(destination);
        int slotsPerDay = switch (pace.toUpperCase(Locale.ROOT)) {
            case "RELAXED" -> 2;
            case "PACKED" -> 3;
            default -> 3;
        };
        double perActivityBudget = Math.max(400, Math.round((budgetInr / Math.max(1, days * slotsPerDay)) * 0.75));
        String[] slots = {"MORNING", "AFTERNOON", "EVENING"};

        List<PlannedActivity> plan = new ArrayList<>();
        for (int d = 1; d <= days; d++) {
            for (int s = 0; s < slotsPerDay; s++) {
                String slot = slots[s];
                boolean indoor = rainyDayMode || slot.equals("EVENING");
                double latOffset = ((d * 0.012) - 0.018) + (s * 0.006);
                double lonOffset = ((s * 0.014) - 0.012) + (d * 0.004);

                String title;
                String desc;
                String category;

                if (rainyDayMode) {
                    category = "INDOOR";
                    title = switch (s) {
                        case 0 -> destination + " Heritage Museum & Gallery (Day " + d + ")";
                        case 1 -> "Artisan Culinary Workshop & Cafe Crawl";
                        default -> "Indoor Cultural Show & Night Market";
                    };
                    desc = "Weather-adaptive indoor experience selected for rainy forecast. Interests: "
                            + (interests != null && !interests.isBlank() ? interests : "Culture & Food");
                } else {
                    category = switch (s) {
                        case 0 -> "CULTURE";
                        case 1 -> "NATURE";
                        default -> "FOOD";
                    };
                    title = switch (s) {
                        case 0 -> destination + " Old Town & Landmark Walk (Day " + d + ")";
                        case 1 -> "Scenic Viewpoint & Local Neighborhood";
                        default -> "Signature Local Dining & Nightlife";
                    };
                    desc = "Curated " + pace.toLowerCase(Locale.ROOT) + " pace stop tailored around "
                            + (interests != null && !interests.isBlank() ? interests : "local highlights") + ".";
                }

                plan.add(new PlannedActivity(
                        d,
                        slot,
                        title,
                        desc,
                        category,
                        center.latitude() + latOffset,
                        center.longitude() + lonOffset,
                        perActivityBudget,
                        indoor
                ));
            }
        }
        return plan;
    }
}
