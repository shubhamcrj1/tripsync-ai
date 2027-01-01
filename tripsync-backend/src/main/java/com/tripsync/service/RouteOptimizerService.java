package com.tripsync.service;

import com.tripsync.domain.ItineraryItem;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Computes day-by-day geographic route metrics and optimizes stop ordering
 * using Nearest-Neighbor initialization followed by 2-opt local search.
 */
@Service
public class RouteOptimizerService {

    private static final double EARTH_RADIUS_KM = 6371.0;

    public record RouteResult(List<ItineraryItem> ordered, double beforeKm, double afterKm, double savedKm) {}

    public double totalDistanceKm(List<ItineraryItem> items) {
        double total = 0.0;
        ItineraryItem prev = null;
        for (ItineraryItem cur : items) {
            if (hasCoords(cur)) {
                if (prev != null) {
                    total += haversineKm(prev.getLatitude(), prev.getLongitude(), cur.getLatitude(), cur.getLongitude());
                }
                prev = cur;
            }
        }
        return round2(total);
    }

    public int estimateTravelMinutes(double distanceKm) {
        if (distanceKm <= 0.05) return 0;
        // Blend walking for short hops and urban transit (~22 km/h) for longer legs
        double avgSpeedKmh = distanceKm < 1.2 ? 4.5 : 22.0;
        return Math.max(3, (int) Math.round((distanceKm / avgSpeedKmh) * 60.0));
    }

    public RouteResult optimize(List<ItineraryItem> dayItems) {
        if (dayItems.size() <= 2) {
            double km = totalDistanceKm(dayItems);
            return new RouteResult(new ArrayList<>(dayItems), km, km, 0.0);
        }

        double before = totalDistanceKm(dayItems);
        List<ItineraryItem> withCoords = new ArrayList<>();
        List<ItineraryItem> withoutCoords = new ArrayList<>();
        for (ItineraryItem item : dayItems) {
            if (hasCoords(item)) withCoords.add(item);
            else withoutCoords.add(item);
        }

        if (withCoords.size() <= 2) {
            return new RouteResult(new ArrayList<>(dayItems), before, before, 0.0);
        }

        // Nearest-neighbor starting from first stop (preserves morning anchor)
        List<ItineraryItem> remaining = new ArrayList<>(withCoords);
        List<ItineraryItem> route = new ArrayList<>();
        route.add(remaining.remove(0));

        while (!remaining.isEmpty()) {
            ItineraryItem last = route.get(route.size() - 1);
            int bestIdx = 0;
            double bestDist = Double.MAX_VALUE;
            for (int i = 0; i < remaining.size(); i++) {
                double d = haversineKm(last.getLatitude(), last.getLongitude(),
                        remaining.get(i).getLatitude(), remaining.get(i).getLongitude());
                if (d < bestDist) {
                    bestDist = d;
                    bestIdx = i;
                }
            }
            route.add(remaining.remove(bestIdx));
        }

        // 2-opt refinement (open path, keeps index 0 anchored)
        boolean improved = true;
        int guard = 0;
        while (improved && guard++ < 50) {
            improved = false;
            double currentDist = totalDistanceKm(route);
            for (int i = 1; i < route.size() - 1; i++) {
                for (int k = i + 1; k < route.size(); k++) {
                    Collections.reverse(route.subList(i, k + 1));
                    double candidateDist = totalDistanceKm(route);
                    if (candidateDist + 0.01 < currentDist) {
                        currentDist = candidateDist;
                        improved = true;
                    } else {
                        Collections.reverse(route.subList(i, k + 1));
                    }
                }
            }
        }

        route.addAll(withoutCoords);
        double after = totalDistanceKm(route);
        double saved = round2(Math.max(0.0, before - after));
        return new RouteResult(route, before, after, saved);
    }

    private boolean hasCoords(ItineraryItem item) {
        return item.getLatitude() != null && item.getLongitude() != null
                && (Math.abs(item.getLatitude()) > 0.0001 || Math.abs(item.getLongitude()) > 0.0001);
    }

    public double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    private double round2(double val) {
        return Math.round(val * 100.0) / 100.0;
    }
}
