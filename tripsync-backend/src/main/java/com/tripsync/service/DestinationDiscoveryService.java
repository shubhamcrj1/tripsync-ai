package com.tripsync.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tripsync.dto.TripDtos.DestinationExploreResponse;
import com.tripsync.dto.TripDtos.NearbyPlaceOption;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Discovers popular nearby tourist hubs / excursion towns before itinerary generation
 * (e.g., searching "Sikkim" surfaces Gangtok, Lachen, Lachung, Pelling, Zuluk, Ravangla).
 * Combines curated tourist circuits with 100% free Nominatim + Wikipedia Geosearch APIs
 * for any destination worldwide.
 */
@Service
public class DestinationDiscoveryService {

    private record CircuitSeed(
            String resolvedName,
            double lat,
            double lon,
            List<NearbyPlaceOption> hubs
    ) {}

    private static final Map<String, CircuitSeed> CURATED_CIRCUITS = Map.ofEntries(
            Map.entry("sikkim", new CircuitSeed("Sikkim, India", 27.3314, 88.6138, List.of(
                    new NearbyPlaceOption("Gangtok", "East Sikkim", "HUB", "Capital hub, MG Marg, Rumtek Monastery & Tsomgo Lake", 0.0, "Base Hub", 27.3314, 88.6138, true),
                    new NearbyPlaceOption("Lachung", "North Sikkim", "VALLEY", "Yumthang Valley of Flowers, Zero Point & hot springs", 118.0, "~5.5 hrs drive", 27.6892, 88.7430, true),
                    new NearbyPlaceOption("Lachen", "North Sikkim", "HIGH_ALTITUDE", "Gateway to Gurudongmar Lake & Chopta Valley", 126.0, "~6 hrs drive", 27.7267, 88.5567, true),
                    new NearbyPlaceOption("Pelling", "West Sikkim", "MOUNTAIN_VIEW", "Kanchenjunga panorama, Skywalk & Pemayangtse Monastery", 132.0, "~5 hrs drive", 27.3195, 88.2400, false),
                    new NearbyPlaceOption("Zuluk", "East Sikkim", "SILK_ROUTE", "Old Silk Route 32-hairpin bends & Thambi sunrise point", 94.0, "~4 hrs drive", 27.2530, 88.7790, false),
                    new NearbyPlaceOption("Ravangla", "South Sikkim", "CULTURE", "Buddha Park (Tathagata Tsal) & Temi Tea Estate", 68.0, "~2.5 hrs drive", 27.3067, 88.3636, false)
            ))),
            Map.entry("gangtok", new CircuitSeed("Gangtok, Sikkim", 27.3314, 88.6138, List.of(
                    new NearbyPlaceOption("Gangtok", "East Sikkim", "HUB", "MG Marg, Enchey & Rumtek Monastery, Ropeway", 0.0, "Base Hub", 27.3314, 88.6138, true),
                    new NearbyPlaceOption("Tsomgo & Nathula", "East Sikkim", "ALPINE_LAKE", "Glacial Changu Lake, Baba Mandir & Indo-China pass", 40.0, "~2 hrs drive", 27.3746, 88.7630, true),
                    new NearbyPlaceOption("Lachung", "North Sikkim", "VALLEY", "Yumthang Valley & snow peaks", 118.0, "~5.5 hrs drive", 27.6892, 88.7430, true),
                    new NearbyPlaceOption("Lachen", "North Sikkim", "HIGH_ALTITUDE", "Gurudongmar Lake & Thangu Valley", 126.0, "~6 hrs drive", 27.7267, 88.5567, false),
                    new NearbyPlaceOption("Pelling", "West Sikkim", "MOUNTAIN_VIEW", "Chenrezig Skywalk & Rabdentse Ruins", 132.0, "~5 hrs drive", 27.3195, 88.2400, false)
            ))),
            Map.entry("goa", new CircuitSeed("Goa, India", 15.2993, 74.1240, List.of(
                    new NearbyPlaceOption("North Goa (Baga & Anjuna)", "North Goa", "BEACH_NIGHTLIFE", "Chapora Fort, Anjuna flea market, beach shacks", 24.0, "~45 min drive", 15.5736, 73.7407, true),
                    new NearbyPlaceOption("Panaji & Old Goa", "Central Goa", "HERITAGE", "Fontainhas Latin Quarter, Basilica of Bom Jesus, Mandovi", 12.0, "~25 min drive", 15.4989, 73.8278, true),
                    new NearbyPlaceOption("South Goa (Palolem & Agonda)", "South Goa", "RELAXED_COAST", "Calm crescent bays, Cola Lagoon kayaking & Cabo de Rama", 44.0, "~1.2 hrs drive", 15.0100, 74.0232, true),
                    new NearbyPlaceOption("Dudhsagar & Mollem", "Eastern Goa", "NATURE", "4-tiered waterfall jeep safari & Bhagwan Mahavir reserve", 52.0, "~1.5 hrs drive", 15.3144, 74.3143, false),
                    new NearbyPlaceOption("Arambol & Ashwem", "Far North Goa", "BOHO_BEACH", "Sweet water lake, cliff sunset & drum circle", 38.0, "~1.1 hrs drive", 15.6868, 73.7042, false)
            ))),
            Map.entry("manali", new CircuitSeed("Manali, Himachal Pradesh", 32.2432, 77.1892, List.of(
                    new NearbyPlaceOption("Manali Town & Old Manali", "Kullu Valley", "HUB", "Hadimba Temple, Vashisht Hot Springs & riverside cafes", 0.0, "Base Hub", 32.2432, 77.1892, true),
                    new NearbyPlaceOption("Solang Valley", "Beas Valley", "ADVENTURE", "Ropeway, paragliding, snow slopes & Anjani Mahadev", 14.0, "~35 min drive", 32.3164, 77.1574, true),
                    new NearbyPlaceOption("Sissu & Atal Tunnel", "Lahaul", "HIGH_ALTITUDE", "Lahaul Valley waterfalls, Chandra River & glacier views", 38.0, "~1.2 hrs drive", 32.4785, 77.1292, true),
                    new NearbyPlaceOption("Kasol & Manikaran", "Parvati Valley", "VALLEY", "Chalal pine trail, Israeli cafes & Manikaran Sahib", 75.0, "~2.5 hrs drive", 32.0100, 77.3150, false),
                    new NearbyPlaceOption("Jibhi & Tirthan Valley", "Seraj", "OFFBEAT", "Jalori Pass, Serolsar Lake & wooden riverside cottages", 102.0, "~3.5 hrs drive", 31.6350, 77.3450, false)
            ))),
            Map.entry("himachal", new CircuitSeed("Himachal Pradesh, India", 32.2432, 77.1892, List.of(
                    new NearbyPlaceOption("Manali", "Kullu", "HUB", "Old Manali cafes, Hadimba Temple & Solang Valley", 0.0, "Base Hub", 32.2432, 77.1892, true),
                    new NearbyPlaceOption("Kasol & Tosh", "Parvati Valley", "VALLEY", "Riverside trails, Kheerganga trek base & cafes", 75.0, "~2.5 hrs drive", 32.0100, 77.3150, true),
                    new NearbyPlaceOption("Shimla & Kufri", "Shimla", "HERITAGE", "Mall Road, Jakhoo Hill & colonial Ridge", 240.0, "~6.5 hrs drive", 31.1048, 77.1734, false),
                    new NearbyPlaceOption("Dharamshala & McLeodGanj", "Kangra", "CULTURE", "Dalai Lama Monastery, Triund trail & Bhagsu waterfall", 230.0, "~6.5 hrs drive", 32.2426, 76.3213, false)
            ))),
            Map.entry("jaipur", new CircuitSeed("Jaipur, Rajasthan", 26.9124, 75.7873, List.of(
                    new NearbyPlaceOption("Jaipur Pink City & Amer", "Jaipur", "HUB", "Hawa Mahal, Amer Fort, City Palace & Johari Bazaar", 0.0, "Base Hub", 26.9124, 75.7873, true),
                    new NearbyPlaceOption("Nahargarh & Jal Mahal", "Aravalli Ridge", "SCENIC", "Sunset ridge fort overlooking Pink City & stepwells", 15.0, "~35 min drive", 26.9373, 75.8155, true),
                    new NearbyPlaceOption("Pushkar & Ajmer", "Ajmer District", "SPIRITUAL", "Sacred Pushkar Lake, Brahma Temple & desert cafes", 145.0, "~2.5 hrs drive", 26.4897, 74.5511, false),
                    new NearbyPlaceOption("Ranthambore", "Sawai Madhopur", "WILDLIFE", "Tiger reserve jeep safari & Ranthambore Fort", 160.0, "~3 hrs drive", 26.0173, 76.5026, false)
            ))),
            Map.entry("udaipur", new CircuitSeed("Udaipur, Rajasthan", 24.5854, 73.7125, List.of(
                    new NearbyPlaceOption("Udaipur City & Lake Pichola", "Udaipur", "HUB", "City Palace, Jag Mandir boat ride & Monsoon Palace", 0.0, "Base Hub", 24.5854, 73.7125, true),
                    new NearbyPlaceOption("Kumbhalgarh Fort", "Rajsamand", "HERITAGE", "Great Wall of India fort ramparts & wildlife sanctuary", 84.0, "~2 hrs drive", 25.1528, 73.5870, true),
                    new NearbyPlaceOption("Chittorgarh", "Mewar", "HERITAGE", "Largest fort complex in India & Vijay Stambh", 112.0, "~2.2 hrs drive", 24.8879, 74.6453, false),
                    new NearbyPlaceOption("Mount Abu", "Sirohi", "HILL_STATION", "Dilwara Jain Temples, Nakki Lake & Sunset Point", 163.0, "~3 hrs drive", 24.5926, 72.7156, false)
            ))),
            Map.entry("kashmir", new CircuitSeed("Kashmir Valley, India", 34.0837, 74.7973, List.of(
                    new NearbyPlaceOption("Srinagar & Dal Lake", "Central Kashmir", "HUB", "Houseboats, Mughal Gardens & Shikara ride", 0.0, "Base Hub", 34.0837, 74.7973, true),
                    new NearbyPlaceOption("Gulmarg", "Baramulla", "ALPINE", "Gondola cable car, Apharwat snow meadows & golf course", 51.0, "~1.5 hrs drive", 34.0484, 74.3805, true),
                    new NearbyPlaceOption("Pahalgam", "Anantnag", "VALLEY", "Betaab Valley, Aru Valley & Lidder River walks", 88.0, "~2.5 hrs drive", 34.0161, 75.3150, true),
                    new NearbyPlaceOption("Sonamarg", "Ganderbal", "GLACIER", "Thajiwas Glacier & Sindh Valley alpine meadows", 80.0, "~2.5 hrs drive", 34.2996, 75.2930, false)
            ))),
            Map.entry("leh", new CircuitSeed("Leh & Ladakh, India", 34.1526, 77.5771, List.of(
                    new NearbyPlaceOption("Leh Town", "Ladakh", "HUB", "Shanti Stupa, Leh Palace & Hall of Fame", 0.0, "Base Hub", 34.1526, 77.5771, true),
                    new NearbyPlaceOption("Nubra Valley", "North Ladakh", "DESERT_VALLEY", "Khardung La pass, Hunder sand dunes & Diskit Monastery", 120.0, "~4.5 hrs drive", 34.5539, 77.5619, true),
                    new NearbyPlaceOption("Pangong Tso", "East Ladakh", "ALPINE_LAKE", "Color-changing high-altitude lake via Chang La pass", 160.0, "~5 hrs drive", 33.7595, 78.6674, true),
                    new NearbyPlaceOption("Tso Moriri", "Changthang", "HIGH_ALTITUDE", "Remote brackish lake & Korzok Monastery", 220.0, "~6.5 hrs drive", 32.9120, 78.3160, false)
            ))),
            Map.entry("kerala", new CircuitSeed("Kerala, India", 10.0889, 77.0595, List.of(
                    new NearbyPlaceOption("Fort Kochi", "Ernakulam", "HERITAGE", "Chinese fishing nets, Jew Town & spice cafes", 0.0, "Gateway Hub", 9.9658, 76.2421, true),
                    new NearbyPlaceOption("Munnar", "Idukki", "TEA_HILLS", "Eravikulam National Park, tea estates & Top Station", 128.0, "~4 hrs drive", 10.0889, 77.0595, true),
                    new NearbyPlaceOption("Alleppey (Alappuzha)", "Backwaters", "BACKWATERS", "Shikara / houseboat cruise & Marari Beach", 53.0, "~1.5 hrs drive", 9.4981, 76.3388, true),
                    new NearbyPlaceOption("Thekkady", "Periyar", "WILDLIFE", "Periyar Lake boat safari & spice plantations", 145.0, "~4 hrs drive", 9.6031, 77.1615, false)
            ))),
            Map.entry("darjeeling", new CircuitSeed("Darjeeling, West Bengal", 27.0410, 88.2663, List.of(
                    new NearbyPlaceOption("Darjeeling Town", "Darjeeling", "HUB", "Tiger Hill sunrise, Toy Train & Happy Valley Tea Estate", 0.0, "Base Hub", 27.0410, 88.2663, true),
                    new NearbyPlaceOption("Kalimpong", "Kalimpong", "HILL_TOWN", "Deolo Hill, orchid nurseries & Zang Dhok Palri Monastery", 50.0, "~2 hrs drive", 27.0594, 88.4695, true),
                    new NearbyPlaceOption("Mirik Lake", "Darjeeling Hills", "LAKE", "Sumendu Lake boating, pine forest & Pashupati border", 49.0, "~1.8 hrs drive", 26.8855, 88.1886, false),
                    new NearbyPlaceOption("Kurseong", "Darjeeling Hills", "TEA_HILLS", "Eagle's Crag & Makaibari Tea Estate", 32.0, "~1.2 hrs drive", 26.8821, 88.2789, false)
            ))),
            Map.entry("rishikesh", new CircuitSeed("Rishikesh, Uttarakhand", 30.0869, 78.2676, List.of(
                    new NearbyPlaceOption("Rishikesh & Tapovan", "Tehri/Dehradun", "HUB", "Triveni Ghat Ganga Aarti, rafting & riverside cafes", 0.0, "Base Hub", 30.0869, 78.2676, true),
                    new NearbyPlaceOption("Haridwar", "Haridwar", "SPIRITUAL", "Har Ki Pauri evening Aarti & Mansa Devi ropeway", 24.0, "~45 min drive", 29.9457, 78.1642, true),
                    new NearbyPlaceOption("Mussoorie & Landour", "Garhwal Hills", "HILL_STATION", "Lal Tibba, Camel's Back Road & Landour Bakehouse", 76.0, "~2.5 hrs drive", 30.4598, 78.0644, false)
            ))),
            Map.entry("tokyo", new CircuitSeed("Tokyo, Japan", 35.6762, 139.6503, List.of(
                    new NearbyPlaceOption("Shibuya & Shinjuku", "West Tokyo", "HUB", "Shibuya Crossing, Meiji Shrine, Omoide Yokocho & ramen alleys", 0.0, "Base Hub", 35.6595, 139.7004, true),
                    new NearbyPlaceOption("Asakusa & Ueno", "East Tokyo", "HERITAGE", "Senso-ji Temple, Nakamise street & Ueno museums", 10.0, "~25 min metro", 35.7148, 139.7967, true),
                    new NearbyPlaceOption("Kamakura", "Kanagawa", "COASTAL_DAYTRIP", "Great Buddha (Kotoku-in), Enoshima & bamboo temples", 56.0, "~1 hr JR train", 35.3192, 139.5467, false),
                    new NearbyPlaceOption("Hakone & Mt. Fuji", "Kanagawa", "MOUNTAIN_ONSEN", "Lake Ashi pirate ship, Owakudani ropeway & hot springs", 85.0, "~1.5 hrs Romancecar", 35.2324, 139.1069, false)
            ))),
            Map.entry("mumbai", new CircuitSeed("Mumbai, Maharashtra", 19.0760, 72.8777, List.of(
                    new NearbyPlaceOption("South Mumbai (Colaba & Fort)", "South Mumbai", "HUB", "Gateway of India, Kala Ghoda & Marine Drive", 0.0, "Base Hub", 18.9220, 72.8347, true),
                    new NearbyPlaceOption("Bandra & Juhu", "Western Suburbs", "FOOD_COAST", "Bandstand promenade, Pali Hill cafes & street food", 16.0, "~40 min drive", 19.0596, 72.8295, true),
                    new NearbyPlaceOption("Lonavala & Khandala", "Sahyadri Hills", "HILL_ESCAPE", "Tiger's Leap, Karla Caves & monsoon viewpoints", 83.0, "~2 hrs expressway", 18.7557, 73.4091, false),
                    new NearbyPlaceOption("Alibaug", "Konkan Coast", "COASTAL", "Ro-Ro ferry ride, Kolaba Fort & Mandwa beach cafes", 45.0, "~1 hr ferry", 18.6414, 72.8722, false)
            ))),
            Map.entry("paris", new CircuitSeed("Paris, France", 48.8566, 2.3522, List.of(
                    new NearbyPlaceOption("Central Paris & Louvre", "Ile-de-France", "HUB", "Louvre, Seine promenade, Eiffel Tower & Le Marais", 0.0, "Base Hub", 48.8566, 2.3522, true),
                    new NearbyPlaceOption("Montmartre & Sacre-Coeur", "North Paris", "CULTURE", "Artists' square, hilltop basilica & bistros", 5.0, "~20 min metro", 48.8867, 2.3431, true),
                    new NearbyPlaceOption("Versailles", "Yvelines", "PALACE_DAYTRIP", "Palace of Versailles, Hall of Mirrors & royal gardens", 21.0, "~40 min RER C", 48.8049, 2.1204, false)
            ))),
            Map.entry("bali", new CircuitSeed("Bali, Indonesia", -8.4095, 115.1889, List.of(
                    new NearbyPlaceOption("Ubud", "Central Bali", "CULTURE_JUNGLE", "Tegallalang Rice Terraces, Monkey Forest & waterfalls", 0.0, "Base Hub", -8.5069, 115.2625, true),
                    new NearbyPlaceOption("Seminyak & Canggu", "South-West Coast", "BEACH_CAFES", "Surf beaches, beach clubs & sunset cafes", 28.0, "~1 hr drive", -8.6478, 115.1385, true),
                    new NearbyPlaceOption("Uluwatu", "Bukit Peninsula", "CLIFF_COAST", "Uluwatu cliff temple, Kecak fire dance & Padang Padang", 46.0, "~1.5 hrs drive", -8.8291, 115.0849, false),
                    new NearbyPlaceOption("Nusa Penida", "Offshore Island", "ISLAND", "Kelingking T-Rex cliff, Angel's Billabong & snorkeling", 35.0, "~45 min fast boat", -8.7278, 115.5444, false)
            )))
    );

    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final Map<String, DestinationExploreResponse> cache = new ConcurrentHashMap<>();

    public DestinationDiscoveryService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(4));
        this.restClient = RestClient.builder()
                .requestFactory(factory)
                .defaultHeader("User-Agent", "TripSyncAI/1.0 (https://github.com/shubhamcrj1/tripsync-ai)")
                .build();
    }

    public DestinationExploreResponse exploreDestination(String rawQuery) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        if (query.isBlank()) {
            throw new IllegalArgumentException("Destination query cannot be empty");
        }
        String cacheKey = query.toLowerCase(Locale.ROOT);
        DestinationExploreResponse cached = cache.get(cacheKey);
        if (cached != null) return cached;

        // 1. Check curated circuit knowledge base (e.g. "Sikkim", "Goa", "Manali", "Kashmir", "Tokyo")
        for (var entry : CURATED_CIRCUITS.entrySet()) {
            if (cacheKey.contains(entry.getKey())) {
                CircuitSeed seed = entry.getValue();
                DestinationExploreResponse res = new DestinationExploreResponse(
                        query, seed.resolvedName(), seed.lat(), seed.lon(), seed.hubs(), "CURATED_CIRCUIT"
                );
                cache.put(cacheKey, res);
                return res;
            }
        }

        // 2. Live free discovery for any destination worldwide: Nominatim + Wikipedia Geosearch
        DestinationExploreResponse live = discoverViaFreeApis(query);
        cache.put(cacheKey, live);
        return live;
    }

    private DestinationExploreResponse discoverViaFreeApis(String query) {
        double centerLat = 28.6139;
        double centerLon = 77.2090;
        String resolvedName = query;
        String source = "OPEN_GEO_DISCOVERY";

        try {
            String encoded = URLEncoder.encode(query, StandardCharsets.UTF_8);
            String nomRaw = restClient.get()
                    .uri("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encoded)
                    .retrieve()
                    .body(String.class);
            JsonNode arr = objectMapper.readTree(nomRaw);
            if (arr.isArray() && !arr.isEmpty()) {
                JsonNode first = arr.get(0);
                centerLat = first.path("lat").asDouble(centerLat);
                centerLon = first.path("lon").asDouble(centerLon);
                String disp = first.path("display_name").asText("");
                if (!disp.isBlank()) {
                    String[] parts = disp.split(",");
                    resolvedName = parts.length >= 2 ? parts[0].trim() + ", " + parts[parts.length - 1].trim() : parts[0].trim();
                }
            }
        } catch (Exception ignored) {
            source = "FALLBACK_LOCAL";
        }

        List<NearbyPlaceOption> options = new ArrayList<>();
        String baseLabel = resolvedName.contains(",") ? resolvedName.substring(0, resolvedName.indexOf(',')).trim() : resolvedName;
        options.add(new NearbyPlaceOption(
                baseLabel + " Central", resolvedName, "HUB",
                "Primary base hub, central markets & key landmarks", 0.0, "Base Hub",
                centerLat, centerLon, true
        ));

        try {
            String wikiUrl = String.format(Locale.US,
                    "https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=%.5f|%.5f&gsradius=25000&gslimit=14&format=json",
                    centerLat, centerLon);
            String wikiRaw = restClient.get().uri(wikiUrl).retrieve().body(String.class);
            JsonNode geo = objectMapper.readTree(wikiRaw).path("query").path("geosearch");
            Set<String> seen = new HashSet<>();
            seen.add(baseLabel.toLowerCase(Locale.ROOT));

            if (geo.isArray()) {
                for (JsonNode n : geo) {
                    String title = n.path("title").asText("").trim();
                    double distMeters = n.path("dist").asDouble(0);
                    double lat = n.path("lat").asDouble(centerLat);
                    double lon = n.path("lon").asDouble(centerLon);
                    if (title.isBlank() || seen.contains(title.toLowerCase(Locale.ROOT))) continue;
                    String lower = title.toLowerCase(Locale.ROOT);
                    if (lower.contains("station") || lower.contains("airport") || lower.contains("constituency")
                            || lower.contains("school") || lower.contains("university") || lower.contains("hospital")) {
                        continue;
                    }
                    seen.add(title.toLowerCase(Locale.ROOT));
                    double km = Math.round((distMeters / 1000.0) * 10.0) / 10.0;
                    int estMinutes = Math.max(15, (int) Math.round((km / 35.0) * 60.0));
                    String drive = km < 2.0 ? "In-city" : (estMinutes >= 60
                            ? String.format(Locale.US, "~%.1f hrs drive", estMinutes / 60.0)
                            : "~" + estMinutes + " min drive");
                    options.add(new NearbyPlaceOption(
                            title, resolvedName, "NEARBY_HIGHLIGHT",
                            "Popular nearby destination discovered around " + baseLabel,
                            km, drive, lat, lon, options.size() < 3
                    ));
                    if (options.size() >= 6) break;
                }
            }
        } catch (Exception ignored) {}

        // Guarantee useful options even when offline
        if (options.size() == 1) {
            options.add(new NearbyPlaceOption(
                    baseLabel + " Old Town & Heritage Quarter", resolvedName, "CULTURE",
                    "Historic quarter, local markets & cultural sites", 4.5, "~15 min drive",
                    centerLat + 0.015, centerLon + 0.012, true
            ));
            options.add(new NearbyPlaceOption(
                    baseLabel + " Scenic Viewpoint & Surroundings", resolvedName, "EXCURSION",
                    "Scenic day excursion & nature viewpoints nearby", 28.0, "~50 min drive",
                    centerLat + 0.08, centerLon - 0.06, false
            ));
        }

        return new DestinationExploreResponse(query, resolvedName, centerLat, centerLon, options, source);
    }
}
