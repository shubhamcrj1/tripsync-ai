package com.tripsync.ai;

import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.*;

/**
 * Smart local itinerary planner that distributes days across opted-in tourist hubs
 * (e.g., Gangtok -> Lachen -> Lachung) and selects real sites + budget-tiered restaurants
 * matching the remaining activity & food budget.
 */
@Component
public class MockSmartTripPlanner implements AiTripPlanner {

    private record HubSpot(
            String title,
            String description,
            String category, // CULTURE | FOOD | NATURE | ADVENTURE | INDOOR
            double lat,
            double lon,
            double baseCostInr,
            boolean indoor,
            String budgetTier // BUDGET | MID | LUXURY
    ) {}

    private static final Map<String, GeoPoint> KNOWN_COORDS = Map.ofEntries(
            Map.entry("tokyo", new GeoPoint(35.6762, 139.6503)),
            Map.entry("kyoto", new GeoPoint(35.0116, 135.7681)),
            Map.entry("sikkim", new GeoPoint(27.3314, 88.6138)),
            Map.entry("gangtok", new GeoPoint(27.3314, 88.6138)),
            Map.entry("lachen", new GeoPoint(27.7267, 88.5567)),
            Map.entry("lachung", new GeoPoint(27.6892, 88.7430)),
            Map.entry("pelling", new GeoPoint(27.3195, 88.2400)),
            Map.entry("zuluk", new GeoPoint(27.2530, 88.7790)),
            Map.entry("ravangla", new GeoPoint(27.3067, 88.3636)),
            Map.entry("tsomgo", new GeoPoint(27.3746, 88.7630)),
            Map.entry("goa", new GeoPoint(15.2993, 74.1240)),
            Map.entry("north goa", new GeoPoint(15.5736, 73.7407)),
            Map.entry("panaji", new GeoPoint(15.4989, 73.8278)),
            Map.entry("south goa", new GeoPoint(15.0100, 74.0232)),
            Map.entry("jaipur", new GeoPoint(26.9124, 75.7873)),
            Map.entry("udaipur", new GeoPoint(24.5854, 73.7125)),
            Map.entry("manali", new GeoPoint(32.2432, 77.1892)),
            Map.entry("solang", new GeoPoint(32.3164, 77.1574)),
            Map.entry("kasol", new GeoPoint(32.0100, 77.3150)),
            Map.entry("sissu", new GeoPoint(32.4785, 77.1292)),
            Map.entry("shimla", new GeoPoint(31.1048, 77.1734)),
            Map.entry("kashmir", new GeoPoint(34.0837, 74.7973)),
            Map.entry("srinagar", new GeoPoint(34.0837, 74.7973)),
            Map.entry("gulmarg", new GeoPoint(34.0484, 74.3805)),
            Map.entry("pahalgam", new GeoPoint(34.0161, 75.3150)),
            Map.entry("rishikesh", new GeoPoint(30.0869, 78.2676)),
            Map.entry("varanasi", new GeoPoint(25.3176, 82.9739)),
            Map.entry("kochi", new GeoPoint(9.9312, 76.2673)),
            Map.entry("kerala", new GeoPoint(10.0889, 77.0595)),
            Map.entry("munnar", new GeoPoint(10.0889, 77.0595)),
            Map.entry("alleppey", new GeoPoint(9.4981, 76.3388)),
            Map.entry("hyderabad", new GeoPoint(17.3850, 78.4867)),
            Map.entry("chennai", new GeoPoint(13.0827, 80.2707)),
            Map.entry("kolkata", new GeoPoint(22.5726, 88.3639)),
            Map.entry("pondicherry", new GeoPoint(11.9416, 79.8083)),
            Map.entry("darjeeling", new GeoPoint(27.0410, 88.2663)),
            Map.entry("leh", new GeoPoint(34.1526, 77.5771)),
            Map.entry("nubra", new GeoPoint(34.5539, 77.5619)),
            Map.entry("pangong", new GeoPoint(33.7595, 78.6674)),
            Map.entry("agra", new GeoPoint(27.1767, 78.0081)),
            Map.entry("amritsar", new GeoPoint(31.6340, 74.8723)),
            Map.entry("mysuru", new GeoPoint(12.2958, 76.6394)),
            Map.entry("ooty", new GeoPoint(11.4102, 76.6950)),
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

    private static final Map<String, List<HubSpot>> HUB_SPOTS = Map.ofEntries(
            Map.entry("gangtok", List.of(
                    new HubSpot("Rumtek Dharma Chakra Monastery", "16th-century seat of the Karma Kagyu lineage with golden stupa.", "CULTURE", 27.2886, 88.5618, 350, true, "BUDGET"),
                    new HubSpot("Tsomgo (Changu) Glacial Lake & Ropeway", "High-altitude glacial lake flanked by prayer flags and yak rides.", "NATURE", 27.3746, 88.7630, 1200, false, "MID"),
                    new HubSpot("Tashi Viewpoint & Ganesh Tok", "Panoramic sunrise view of Mount Kanchenjunga peaks.", "NATURE", 27.3679, 88.6126, 250, false, "BUDGET"),
                    new HubSpot("Namgyal Institute of Tibetology", "Rare Tibetan manuscripts, thangkas, and Himalayan heritage museum.", "INDOOR", 27.3164, 88.6048, 200, true, "BUDGET"),
                    new HubSpot("Taste of Tibet (MG Marg)", "Iconic Sikkimese thukpa, steamed momos & sha phaley in pedestrian plaza.", "FOOD", 27.3290, 88.6126, 450, true, "BUDGET"),
                    new HubSpot("The Coffee Shop & Nimtho (MG Marg)", "Authentic Sikkimese thali, gundruk, and Himalayan coffee.", "FOOD", 27.3302, 88.6130, 950, true, "MID"),
                    new HubSpot("Mayfair Orchid Fine Dining", "Curated multi-course Himalayan & pan-Asian dinner experience.", "FOOD", 27.2896, 88.5912, 2200, true, "LUXURY")
            )),
            Map.entry("lachen", List.of(
                    new HubSpot("Gurudongmar Lake Excursion (17,800 ft)", "Sacred turquoise glacial lake near the Tibetan plateau.", "NATURE", 28.0258, 88.7097, 1800, false, "MID"),
                    new HubSpot("Chopta Valley Alpine Meadows", "Pine forests, frozen streams, and rhododendron trails.", "NATURE", 27.8992, 88.5260, 400, false, "BUDGET"),
                    new HubSpot("Lachen Monastery (Ngodub Choling)", "Peaceful hilltop gompa overlooking the Lachen river valley.", "INDOOR", 27.7288, 88.5572, 150, true, "BUDGET"),
                    new HubSpot("Lachen Dzumsa Kitchen", "Warm local Tibetan noodle soups, butter tea, and homestyle meals.", "FOOD", 27.7265, 88.5564, 380, true, "BUDGET"),
                    new HubSpot("Apple Orchard Lodge Dining Room", "Hot Himalayan buffet & herbal teas after high-altitude excursion.", "FOOD", 27.7294, 88.5588, 850, true, "MID")
            )),
            Map.entry("lachung", List.of(
                    new HubSpot("Yumthang Valley of Flowers", "Alpine valley framed by snow peaks, grazing yaks & Teesta tributaries.", "NATURE", 27.8268, 88.6958, 900, false, "MID"),
                    new HubSpot("Zero Point (Yumesamdong)", "Snow-covered mountain pass at 15,300 ft at the road's end.", "ADVENTURE", 27.9177, 88.6997, 1600, false, "MID"),
                    new HubSpot("Lachung Monastery & Handicraft Centre", "19th-century Nyingma monastery & indoor weaving cooperative.", "INDOOR", 27.6860, 88.7450, 200, true, "BUDGET"),
                    new HubSpot("Yumthang Riverside Tea & Maggi Stall", "Hot ginger tea, momos, and noodles by the alpine river.", "FOOD", 27.7980, 88.7040, 300, true, "BUDGET"),
                    new HubSpot("Chestnut Retreat Bistro (Lachung)", "Fresh mountain trout, Sikkimese curry, and warm hearth dining.", "FOOD", 27.6908, 88.7445, 900, true, "MID")
            )),
            Map.entry("pelling", List.of(
                    new HubSpot("Chenrezig Statue & Glass Skywalk", "137-ft statue reached via India's first glass skywalk over the valley.", "CULTURE", 27.3198, 88.2412, 450, false, "BUDGET"),
                    new HubSpot("Pemayangtse Monastery & Rabdentse Ruins", "300-year-old monastery and ancient Sikkimese capital ruins.", "INDOOR", 27.3045, 88.2528, 300, true, "BUDGET"),
                    new HubSpot("Khecheopalri Wishing Lake", "Sacred forest-ringed lake revered by Buddhists and Hindus.", "NATURE", 27.3490, 88.1870, 500, false, "MID"),
                    new HubSpot("Melting Point Restaurant (Pelling)", "Wood-fired pizzas, momos, and Kanchenjunga balcony seating.", "FOOD", 27.3204, 88.2398, 700, true, "MID")
            )),
            Map.entry("goa", List.of(
                    new HubSpot("Chapora Fort & Vagator Cliff Walk", "Laterite fort ruins overlooking Chapora estuary and Arabian Sea.", "CULTURE", 15.6054, 73.7364, 150, false, "BUDGET"),
                    new HubSpot("Fontainhas Latin Quarter & Basilica of Bom Jesus", "UNESCO baroque churches and colorful Portuguese lanes.", "INDOOR", 15.4989, 73.8278, 300, true, "BUDGET"),
                    new HubSpot("Palolem & Cola Lagoon Kayaking", "Calm crescent bay and freshwater backwater kayaking.", "ADVENTURE", 15.0100, 74.0232, 1100, false, "MID"),
                    new HubSpot("Curlies / Vinayak Family Restaurant (Assagao)", "Authentic Goan fish thali, xacuti, and prawn balchao.", "FOOD", 15.5912, 73.7764, 650, true, "BUDGET"),
                    new HubSpot("Thalassa / Gunpowder Assagao", "Sunset Mediterranean-Goan dining in a lush heritage courtyard.", "FOOD", 15.5964, 73.7788, 1800, true, "MID"),
                    new HubSpot("Martin's Corner / Fisherman's Wharf", "Celebrated Goan seafood & live Konkani music dinner.", "FOOD", 15.2912, 73.9225, 2500, true, "LUXURY")
            )),
            Map.entry("manali", List.of(
                    new HubSpot("Hadimba Devi Temple & Cedar Forest", "16th-century pagoda-style wooden temple amidst deodar pines.", "CULTURE", 32.2484, 77.1806, 200, false, "BUDGET"),
                    new HubSpot("Solang Valley Ropeway & Paragliding", "Alpine meadow adventure hub with gondola and snow slopes.", "ADVENTURE", 32.3164, 77.1574, 1600, false, "MID"),
                    new HubSpot("Atal Tunnel & Sissu Waterfall", "High-altitude engineering marvel opening into Lahaul Valley.", "NATURE", 32.4785, 77.1292, 950, false, "MID"),
                    new HubSpot("Cafe 1947 & Dylan's Toasted & Roasted", "Iconic Old Manali riverside cafe with live acoustic sets.", "FOOD", 32.2570, 77.1815, 650, true, "BUDGET"),
                    new HubSpot("Johnson's Cafe & Himalayan Trout Grill", "Fresh Beas river trout, apple cider & cozy lodge dining.", "FOOD", 32.2465, 77.1872, 1300, true, "MID")
            )),
            Map.entry("jaipur", List.of(
                    new HubSpot("Amer Fort & Panna Meena Ka Kund", "Hilltop Rajput palace complex and geometric stepwell.", "CULTURE", 26.9855, 75.8513, 550, false, "BUDGET"),
                    new HubSpot("City Palace & Albert Hall Museum", "Royal courtyards, textiles gallery, and Indo-Saracenic museum.", "INDOOR", 26.9258, 75.8237, 700, true, "MID"),
                    new HubSpot("Nahargarh Fort Sunset Ridge", "Golden-hour panoramic view over the Pink City skyline.", "NATURE", 26.9373, 75.8155, 300, false, "BUDGET"),
                    new HubSpot("Lassiwala & Rawat Misthan Bhandar", "Famous Jaipur pyaaz kachori, kulhad lassi & street snacks.", "FOOD", 26.9165, 75.8124, 350, true, "BUDGET"),
                    new HubSpot("Peacock Rooftop / 1135 AD (Amer)", "Royal Rajasthani laal maas, dal baati churma & rooftop views.", "FOOD", 26.9859, 75.8505, 1600, true, "MID")
            )),
            Map.entry("tokyo", List.of(
                    new HubSpot("Senso-ji Temple & Nakamise Street", "Tokyo's oldest Buddhist temple with traditional snack stalls.", "CULTURE", 35.7148, 139.7967, 400, false, "BUDGET"),
                    new HubSpot("teamLab Planets / Mori Art Museum", "Immersive digital art museum & indoor observation gallery.", "INDOOR", 35.6491, 139.7897, 2400, true, "MID"),
                    new HubSpot("Meiji Jingu Shrine & Yoyogi Park", "Forested Shinto shrine beside Harajuku's fashion street.", "NATURE", 35.6764, 139.6993, 300, false, "BUDGET"),
                    new HubSpot("Ichiran Shibuya / Omoide Yokocho Ramen", "Classic tonkotsu ramen booths and smoky yakitori alleys.", "FOOD", 35.6612, 139.6995, 1100, true, "BUDGET"),
                    new HubSpot("Tsukiji Outer Market & Ginza Izakaya", "Fresh sashimi bowls, tamagoyaki, and craft sushi dinner.", "FOOD", 35.6655, 139.7707, 2600, true, "MID")
            ))
    );

    @Override
    public String getProviderName() {
        return "smart-local-planner";
    }

    @Override
    public GeoPoint resolveDestinationCoords(String destination) {
        String lower = (destination == null ? "" : destination).toLowerCase(Locale.ROOT);
        return KNOWN_COORDS.entrySet().stream()
                .filter(e -> lower.contains(e.getKey()))
                .map(Map.Entry::getValue)
                .findFirst()
                .orElse(new GeoPoint(28.6139, 77.2090));
    }

    @Override
    public List<PlannedActivity> generateItinerary(
            String destination,
            int days,
            double budgetInr,
            String pace,
            String interests,
            boolean rainyDayMode,
            LocalDate startDate,
            List<String> selectedHubs
    ) {
        List<String> hubs = (selectedHubs == null || selectedHubs.isEmpty())
                ? List.of(destination.contains(",") ? destination.substring(0, destination.indexOf(',')).trim() : destination)
                : selectedHubs;

        int slotsPerDay = "RELAXED".equalsIgnoreCase(pace) ? 2 : 3;
        double perSlotBudget = Math.max(300.0, budgetInr / Math.max(1, days * slotsPerDay));
        String targetTier = perSlotBudget < 750 ? "BUDGET" : perSlotBudget < 1800 ? "MID" : "LUXURY";
        String[] slots = {"MORNING", "AFTERNOON", "EVENING"};

        List<PlannedActivity> plan = new ArrayList<>();
        Map<String, Integer> usedCounts = new HashMap<>();

        for (int d = 1; d <= days; d++) {
            int hubIdx = hubs.size() == 1 ? 0 : (int) Math.floor((double) (d - 1) * hubs.size() / Math.max(1, days));
            String dayHub = hubs.get(Math.min(hubs.size() - 1, Math.max(0, hubIdx)));
            GeoPoint hubCenter = resolveDestinationCoords(dayHub + " " + destination);
            List<HubSpot> hubCatalog = findSpotsForHub(dayHub, destination);

            for (int s = 0; s < slotsPerDay; s++) {
                String slot = slots[s];
                boolean wantFood = (slotsPerDay == 3 && s == 2) || (slotsPerDay == 2 && s == 1);

                HubSpot chosen = pickSpot(hubCatalog, wantFood, rainyDayMode, targetTier, usedCounts);
                if (chosen != null) {
                    usedCounts.merge(chosen.title(), 1, Integer::sum);
                    double cost = adjustCostToBudget(chosen.baseCostInr(), perSlotBudget);
                    plan.add(new PlannedActivity(
                            d, slot, chosen.title(),
                            chosen.description() + " (" + dayHub + ")",
                            rainyDayMode && !wantFood ? "INDOOR" : chosen.category(),
                            chosen.lat(), chosen.lon(),
                            cost,
                            rainyDayMode || chosen.indoor()
                    ));
                } else {
                    // Dynamic fallback for cities not in curated catalog
                    double latOffset = ((d * 0.011) - 0.015) + (s * 0.006);
                    double lonOffset = ((s * 0.012) - 0.010) + (d * 0.004);
                    String category = wantFood ? "FOOD" : (rainyDayMode ? "INDOOR" : (s == 0 ? "CULTURE" : "NATURE"));
                    String title = wantFood
                            ? (targetTier.equals("BUDGET") ? dayHub + " Local Eatery & Street Cafe" : dayHub + " Signature Regional Kitchen")
                            : (rainyDayMode ? dayHub + " Heritage Museum & Gallery" : (s == 0 ? dayHub + " Central Landmark & Old Quarter" : dayHub + " Scenic Viewpoint & Walk"));
                    String desc = (wantFood ? "Budget-matched dining stop in " : "Curated sightseeing stop in ")
                            + dayHub + (interests != null && !interests.isBlank() ? " · Interests: " + interests : "");
                    double cost = Math.round(Math.max(250, perSlotBudget * (wantFood ? 0.85 : 0.75)) / 50.0) * 50.0;
                    plan.add(new PlannedActivity(
                            d, slot, title, desc, category,
                            hubCenter.latitude() + latOffset, hubCenter.longitude() + lonOffset,
                            cost, rainyDayMode || wantFood
                    ));
                }
            }
        }
        return plan;
    }

    private List<HubSpot> findSpotsForHub(String dayHub, String destination) {
        String hLower = dayHub.toLowerCase(Locale.ROOT);
        for (var e : HUB_SPOTS.entrySet()) {
            if (hLower.contains(e.getKey())) return e.getValue();
        }
        String dLower = destination.toLowerCase(Locale.ROOT);
        for (var e : HUB_SPOTS.entrySet()) {
            if (dLower.contains(e.getKey())) return e.getValue();
        }
        return List.of();
    }

    private HubSpot pickSpot(
            List<HubSpot> catalog,
            boolean wantFood,
            boolean rainyDayMode,
            String targetTier,
            Map<String, Integer> usedCounts
    ) {
        if (catalog.isEmpty()) return null;
        return catalog.stream()
                .filter(s -> wantFood == "FOOD".equals(s.category()))
                .filter(s -> !rainyDayMode || s.indoor() || "FOOD".equals(s.category()))
                .min(Comparator
                        .comparingInt((HubSpot s) -> usedCounts.getOrDefault(s.title(), 0))
                        .thenComparingInt(s -> tierDistance(s.budgetTier(), targetTier)))
                .orElse(null);
    }

    private int tierDistance(String spotTier, String targetTier) {
        Map<String, Integer> rank = Map.of("BUDGET", 0, "MID", 1, "LUXURY", 2);
        return Math.abs(rank.getOrDefault(spotTier, 1) - rank.getOrDefault(targetTier, 1));
    }

    private double adjustCostToBudget(double baseCost, double perSlotBudget) {
        double capped = Math.min(baseCost, Math.max(250, perSlotBudget * 1.15));
        return Math.round(capped / 50.0) * 50.0;
    }
}
