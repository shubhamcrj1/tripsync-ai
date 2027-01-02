package com.tripsync.controller;

import com.tripsync.domain.User;
import com.tripsync.dto.TripDtos.*;
import com.tripsync.service.DestinationDiscoveryService;
import com.tripsync.service.TripService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/trips")
public class TripController {

    private final TripService tripService;
    private final DestinationDiscoveryService destinationDiscoveryService;

    public TripController(TripService tripService, DestinationDiscoveryService destinationDiscoveryService) {
        this.tripService = tripService;
        this.destinationDiscoveryService = destinationDiscoveryService;
    }

    @GetMapping("/destinations/explore")
    public DestinationExploreResponse exploreDestination(@RequestParam String query) {
        return destinationDiscoveryService.exploreDestination(query);
    }

    @GetMapping
    public List<TripDetailDto> list(@AuthenticationPrincipal User user) {
        return tripService.listTrips(user);
    }

    @GetMapping("/{id}")
    public TripDetailDto getOne(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return tripService.getTripDetail(user, id);
    }

    @GetMapping("/shared/{shareCode}")
    public TripDetailDto getShared(@PathVariable String shareCode) {
        return tripService.getSharedTrip(shareCode);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TripDetailDto create(@AuthenticationPrincipal User user, @Valid @RequestBody CreateTripRequest req) {
        return tripService.createTrip(user, req);
    }

    @GetMapping("/{id}/stays/{dayNumber}/options")
    public List<HotelOptionDto> getStayOptions(@PathVariable Long id, @PathVariable int dayNumber) {
        return tripService.getStayAlternatives(id, dayNumber);
    }

    @PatchMapping("/{id}/stays/{stayId}")
    public TripDetailDto selectStay(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long stayId,
            @Valid @RequestBody SelectStayRequest req
    ) {
        return tripService.selectStay(user, id, stayId, req);
    }

    @PostMapping("/{id}/stays/{stayId}/lock")
    public TripDetailDto toggleStayLock(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long stayId
    ) {
        return tripService.toggleStayLock(user, id, stayId);
    }

    @PostMapping("/{id}/replan/preview")
    public ReplanPreviewDto previewReplan(
            @PathVariable Long id,
            @Valid @RequestBody ReplanRequest req
    ) {
        return tripService.previewReplan(id, req);
    }

    @PostMapping("/{id}/replan")
    public TripDetailDto replan(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @Valid @RequestBody ReplanRequest req
    ) {
        return tripService.replanTrip(user, id, req);
    }

    @PostMapping("/{id}/days/{dayNumber}/optimize")
    public RouteOptimizeResponse optimizeDay(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable int dayNumber
    ) {
        return tripService.optimizeDayRoute(user, id, dayNumber);
    }

    @PostMapping("/{id}/items")
    @ResponseStatus(HttpStatus.CREATED)
    public TripDetailDto addItem(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @Valid @RequestBody AddItemRequest req
    ) {
        return tripService.addItem(user, id, req);
    }

    @PatchMapping("/{id}/items/{itemId}")
    public TripDetailDto updateItem(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long itemId,
            @Valid @RequestBody UpdateItemRequest req
    ) {
        return tripService.updateItem(user, id, itemId, req);
    }

    @DeleteMapping("/{id}/items/{itemId}")
    public TripDetailDto deleteItem(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long itemId
    ) {
        return tripService.deleteItem(user, id, itemId);
    }

    @PostMapping("/{id}/items/{itemId}/vote")
    public TripDetailDto toggleVote(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long itemId
    ) {
        return tripService.toggleVote(user, id, itemId);
    }

    @PostMapping("/{id}/items/{itemId}/lock")
    public TripDetailDto toggleLock(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long itemId
    ) {
        return tripService.toggleLock(user, id, itemId);
    }

    @PostMapping("/{id}/expenses")
    @ResponseStatus(HttpStatus.CREATED)
    public TripDetailDto addExpense(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @Valid @RequestBody AddExpenseRequest req
    ) {
        return tripService.addExpense(user, id, req);
    }

    @PostMapping("/{id}/expenses/{expenseId}/settle")
    public TripDetailDto toggleExpenseSettled(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long expenseId
    ) {
        return tripService.toggleExpenseSettled(user, id, expenseId);
    }

    @DeleteMapping("/{id}/expenses/{expenseId}")
    public TripDetailDto deleteExpense(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @PathVariable Long expenseId
    ) {
        return tripService.deleteExpense(user, id, expenseId);
    }

    @GetMapping("/{id}/export/ics")
    public ResponseEntity<String> exportIcs(@PathVariable Long id) {
        String ics = tripService.exportTripIcs(id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=tripsync-" + id + ".ics")
                .contentType(MediaType.parseMediaType("text/calendar; charset=utf-8"))
                .body(ics);
    }
}
