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
            Map.entry("bangkok", new GeoPoint(13.7563, 100.5018)),
            Map.entry("chikmagalur", new GeoPoint(13.3161, 75.7720)),
            Map.entry("chikmaglur", new GeoPoint(13.3161, 75.7720)),
            Map.entry("chikkamagaluru", new GeoPoint(13.3161, 75.7720)),
            Map.entry("coorg", new GeoPoint(12.3375, 75.8069)),
            Map.entry("kodagu", new GeoPoint(12.3375, 75.8069)),
            Map.entry("wayanad", new GeoPoint(11.6854, 76.1320)),
            Map.entry("hampi", new GeoPoint(15.3350, 76.4600)),
            Map.entry("gangtok", new GeoPoint(27.3314, 88.6138)),
            Map.entry("sikkim", new GeoPoint(27.3314, 88.6138)),
            Map.entry("shillong", new GeoPoint(25.5788, 91.8933)),
            Map.entry("kodaikanal", new GeoPoint(10.2381, 77.4892)),
            Map.entry("lonavala", new GeoPoint(18.7557, 73.4091)),
            Map.entry("mahabaleshwar", new GeoPoint(17.9307, 73.6477)),
            Map.entry("nainital", new GeoPoint(29.3919, 79.4542)),
            Map.entry("mussoorie", new GeoPoint(30.4598, 78.0644)),
            Map.entry("gokarna", new GeoPoint(14.5479, 74.3188)),
            Map.entry("varkala", new GeoPoint(8.7379, 76.7163)),
            Map.entry("alleppey", new GeoPoint(9.4981, 76.3388)),
            Map.entry("alappuzha", new GeoPoint(9.4981, 76.3388)),
            Map.entry("jodhpur", new GeoPoint(26.2389, 73.0243)),
            Map.entry("jaisalmer", new GeoPoint(26.9157, 70.9083)),
            Map.entry("pushkar", new GeoPoint(26.4897, 74.5511)),
            Map.entry("dharamshala", new GeoPoint(32.2190, 76.3234)),
            Map.entry("kasol", new GeoPoint(32.0100, 77.3150)),
            Map.entry("spiti", new GeoPoint(32.2461, 78.0349))
    );

    @Override
    public String getProviderName() {
        return "smart-local-planner";
    }

    @Override
    public GeoPoint resolveDestinationCoords(String destination) {
        String lower = destination.toLowerCase(Locale.ROOT);
        GeoPoint known = KNOWN_COORDS.entrySet().stream()
                .filter(e -> lower.contains(e.getKey()))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(null);
        if (known != null) {
            return known;
        }
        try {
            var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
            factory.setConnectTimeout(java.time.Duration.ofSeconds(3));
            factory.setReadTimeout(java.time.Duration.ofSeconds(5));
            var client = org.springframework.web.client.RestClient.builder()
                    .baseUrl("https://geocoding-api.open-meteo.com")
                    .requestFactory(factory)
                    .build();
            var root = client.get()
                    .uri(uriBuilder -> uriBuilder.path("/v1/search").queryParam("name", destination).queryParam("count", 1).build())
                    .retrieve()
                    .body(com.fasterxml.jackson.databind.JsonNode.class);
            if (root != null && root.has("results") && root.get("results").isArray() && !root.get("results").isEmpty()) {
                var first = root.get("results").get(0);
                return new GeoPoint(first.get("latitude").asDouble(), first.get("longitude").asDouble());
            }
        } catch (Exception ignored) {
        }
        return new GeoPoint(28.6139, 77.2090); // Default New Delhi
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
