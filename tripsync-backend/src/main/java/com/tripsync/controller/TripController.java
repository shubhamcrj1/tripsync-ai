package com.tripsync.controller;

import com.tripsync.domain.User;
import com.tripsync.dto.TripDtos.*;
import com.tripsync.service.TripService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/trips")
public class TripController {

    private final TripService tripService;

    public TripController(TripService tripService) {
        this.tripService = tripService;
    }

    @GetMapping
    public List<TripDetailDto> list(@AuthenticationPrincipal User user) {
        return tripService.listTrips(user);
    }

    @GetMapping("/{id}")
    public TripDetailDto getOne(@AuthenticationPrincipal User user, @PathVariable Long id) {
        return tripService.getTripDetail(user, id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public TripDetailDto create(@AuthenticationPrincipal User user, @Valid @RequestBody CreateTripRequest req) {
        return tripService.createTrip(user, req);
    }

    @PostMapping("/{id}/replan")
    public TripDetailDto replan(
            @AuthenticationPrincipal User user,
            @PathVariable Long id,
            @Valid @RequestBody ReplanRequest req
    ) {
        return tripService.replanTrip(user, id, req);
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
}
