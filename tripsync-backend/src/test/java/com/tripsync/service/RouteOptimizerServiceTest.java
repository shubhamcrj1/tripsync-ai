package com.tripsync.service;

import com.tripsync.domain.ItineraryItem;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class RouteOptimizerServiceTest {

    private final RouteOptimizerService optimizer = new RouteOptimizerService();

    private ItineraryItem item(String title, double lat, double lon) {
        ItineraryItem i = new ItineraryItem();
        i.setTitle(title);
        i.setLatitude(lat);
        i.setLongitude(lon);
        return i;
    }

    @Test
    void optimizesZigZagDayRouteAndReducesDistance() {
        // Deliberately zig-zagged Goa stops
        ItineraryItem north = item("Chapora Fort", 15.605, 73.736);
        ItineraryItem south = item("Colva Beach", 15.279, 73.913);
        ItineraryItem midNorth = item("Anjuna Market", 15.573, 73.741);
        ItineraryItem panaji = item("Fontainhas", 15.498, 73.830);

        RouteOptimizerService.RouteResult result = optimizer.optimize(List.of(north, south, midNorth, panaji));

        assertThat(result.afterKm()).isLessThan(result.beforeKm());
        assertThat(result.savedKm()).isGreaterThan(10.0);
        assertThat(result.ordered().get(0).getTitle()).isEqualTo("Chapora Fort");
        assertThat(result.ordered().get(1).getTitle()).isEqualTo("Anjuna Market");
    }
}
