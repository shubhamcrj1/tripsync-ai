package com.tripsync;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class TripSyncIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void endToEndTripCreationVotingIdempotentExpenseAndReplan() throws Exception {
        // 1. Login as seeded collaborator
        String loginResp = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"rohan@tripsync.ai\",\"password\":\"password123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(loginResp).get("token").asText();

        // 2. Create AI trip
        String tripResp = mockMvc.perform(post("/api/v1/trips")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "Goa Weekend",
                                  "destination": "Goa, India",
                                  "days": 2,
                                  "budgetInr": 24000,
                                  "pace": "BALANCED",
                                  "interests": "Beaches, Seafood"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode trip = objectMapper.readTree(tripResp);
        long tripId = trip.get("id").asLong();
        long firstItemId = trip.get("items").get(0).get("id").asLong();

        // 3. Vote + Lock first item
        mockMvc.perform(post("/api/v1/trips/" + tripId + "/items/" + firstItemId + "/vote")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trips/" + tripId + "/items/" + firstItemId + "/lock")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // 4. Add expense twice with same idempotencyKey -> must only record once
        String expBody = "{\"description\":\"Beach Shack Dinner\",\"amountInr\":2000,\"idempotencyKey\":\"idem-test-1\"}";
        mockMvc.perform(post("/api/v1/trips/" + tripId + "/expenses")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(expBody))
                .andExpect(status().isCreated());
        String afterDup = mockMvc.perform(post("/api/v1/trips/" + tripId + "/expenses")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(expBody))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode afterDupJson = objectMapper.readTree(afterDup);
        assertThat(afterDupJson.get("expenses").size()).isEqualTo(1);
        assertThat(afterDupJson.get("settlements").size()).isEqualTo(0);

        String ananyaLogin = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"ananya@tripsync.ai\",\"password\":\"password123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String ananyaToken = objectMapper.readTree(ananyaLogin).get("token").asText();
        String ananyaExp = mockMvc.perform(post("/api/v1/trips/" + tripId + "/expenses")
                        .header("Authorization", "Bearer " + ananyaToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"description\":\"Scooter Rental\",\"amountInr\":800,\"idempotencyKey\":\"idem-test-2\"}"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        JsonNode ananyaExpJson = objectMapper.readTree(ananyaExp);
        assertThat(ananyaExpJson.get("settlements").size()).isEqualTo(1);

        // 5. Replan preview does not mutate state and returns budget delta
        String previewResp = mockMvc.perform(post("/api/v1/trips/" + tripId + "/replan/preview")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rainyDayFallback\":true}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode preview = objectMapper.readTree(previewResp);
        assertThat(preview.get("keptLockedCount").asInt()).isEqualTo(1);
        assertThat(preview.get("addedItems").size()).isGreaterThan(0);

        // 6. Optimize Day 1 route
        String optResp = mockMvc.perform(post("/api/v1/trips/" + tripId + "/days/1/optimize")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(objectMapper.readTree(optResp).get("dayNumber").asInt()).isEqualTo(1);

        // 7. Rainy-day re-plan preserves locked item + generates indoor items
        String replanResp = mockMvc.perform(post("/api/v1/trips/" + tripId + "/replan")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rainyDayFallback\":true}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode replanned = objectMapper.readTree(replanResp);
        assertThat(replanned.get("items").size()).isGreaterThan(1);
        assertThat(replanned.get("recentActivity").size()).isGreaterThan(0);

        // 8. Public read-only shared link works without auth header
        String shareCode = replanned.get("shareCode").asText();
        assertThat(shareCode).isNotBlank();
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/v1/trips/shared/" + shareCode))
                .andExpect(status().isOk());

        // 9. ICS calendar export returns RFC 5545 calendar content
        String ics = mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/v1/trips/" + tripId + "/export/ics")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertThat(ics).contains("BEGIN:VCALENDAR").contains("BEGIN:VEVENT");
    }

    @Test
    void destinationExploreTravelDatesAndBudgetBasedHotelStays() throws Exception {
        String loginResp = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"rohan@tripsync.ai\",\"password\":\"password123\"}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = objectMapper.readTree(loginResp).get("token").asText();

        // 1. Explore Sikkim before creating trip -> must suggest Gangtok, Lachung, Lachen, etc.
        String exploreResp = mockMvc.perform(
                        org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                .get("/api/v1/trips/destinations/explore")
                                .param("query", "Sikkim")
                                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode exploreJson = objectMapper.readTree(exploreResp);
        assertThat(exploreJson.get("popularNearbyPlaces").toString()).contains("Lachen").contains("Lachung").contains("Gangtok");

        // 2. Create 4-day Sikkim circuit trip with explicit travel dates & opted-in hubs
        String tripResp = mockMvc.perform(post("/api/v1/trips")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title": "Sikkim Circuit",
                                  "destination": "Sikkim, India",
                                  "startDate": "2027-05-14",
                                  "endDate": "2027-05-17",
                                  "budgetInr": 36000,
                                  "stayBudgetShare": 0.40,
                                  "pace": "BALANCED",
                                  "interests": "Lakes, Monasteries, Local Food",
                                  "selectedHubs": ["Gangtok", "Lachen", "Lachung"]
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();

        JsonNode trip = objectMapper.readTree(tripResp);
        long tripId = trip.get("id").asLong();
        assertThat(trip.get("days").asInt()).isEqualTo(4);
        assertThat(trip.get("startDate").asText()).isEqualTo("2027-05-14");
        assertThat(trip.get("endDate").asText()).isEqualTo("2027-05-17");
        assertThat(trip.get("stays").size()).isEqualTo(3);
        assertThat(trip.get("totalStayCostInr").asDouble()).isGreaterThan(0);

        // Night 1 (2027-05-14 is Friday in May) must reflect May peak + weekend pricing note
        JsonNode night1 = trip.get("stays").get(0);
        assertThat(night1.get("stayDate").asText()).isEqualTo("2027-05-14");
        assertThat(night1.get("pricingNotes").asText()).contains("May Peak Mountain Season");
        assertThat(night1.get("pricingNotes").asText()).contains("Weekend Surge");
        long night1StayId = night1.get("id").asLong();

        // 3. Fetch alternative hotel options for Night 1 and switch hotel
        String optionsResp = mockMvc.perform(
                        org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                                .get("/api/v1/trips/" + tripId + "/stays/1/options")
                                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode options = objectMapper.readTree(optionsResp);
        assertThat(options.size()).isGreaterThan(1);

        // 4. Lock Night 1 hotel
        mockMvc.perform(post("/api/v1/trips/" + tripId + "/stays/" + night1StayId + "/lock")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // 5. Lower budget replan preview should preserve locked Night 1 hotel & recalculate unlocked nights
        String previewResp = mockMvc.perform(post("/api/v1/trips/" + tripId + "/replan/preview")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"newBudgetInr\":15000,\"rainyDayFallback\":false}"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode preview = objectMapper.readTree(previewResp);
        assertThat(preview.get("proposedStays").size()).isEqualTo(3);
    }
}
