package com.tripsync.service;

import com.tripsync.ai.AiTripPlanner;
import com.tripsync.ai.AiTripPlannerRouter;
import com.tripsync.domain.*;
import com.tripsync.dto.TripDtos.*;
import com.tripsync.repository.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TripService {

    private static final List<String> SLOT_ORDER = List.of("MORNING", "AFTERNOON", "EVENING");

    private final TripRepository tripRepository;
    private final ItineraryItemRepository itemRepository;
    private final TripStayRepository stayRepository;
    private final ItemVoteRepository voteRepository;
    private final TripExpenseRepository expenseRepository;
    private final TripActivityLogRepository activityLogRepository;
    private final UserRepository userRepository;
    private final AiTripPlannerRouter plannerRouter;
    private final WeatherService weatherService;
    private final ExpenseSettlementService settlementService;
    private final RouteOptimizerService routeOptimizerService;
    private final HotelRecommendationService hotelRecommendationService;
    private final DestinationDiscoveryService destinationDiscoveryService;
    private final SimpMessagingTemplate messagingTemplate;

    public TripService(
            TripRepository tripRepository,
            ItineraryItemRepository itemRepository,
            TripStayRepository stayRepository,
            ItemVoteRepository voteRepository,
            TripExpenseRepository expenseRepository,
            TripActivityLogRepository activityLogRepository,
            UserRepository userRepository,
            AiTripPlannerRouter plannerRouter,
            WeatherService weatherService,
            ExpenseSettlementService settlementService,
            RouteOptimizerService routeOptimizerService,
            HotelRecommendationService hotelRecommendationService,
            DestinationDiscoveryService destinationDiscoveryService,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.tripRepository = tripRepository;
        this.itemRepository = itemRepository;
        this.stayRepository = stayRepository;
        this.voteRepository = voteRepository;
        this.expenseRepository = expenseRepository;
        this.activityLogRepository = activityLogRepository;
        this.userRepository = userRepository;
        this.plannerRouter = plannerRouter;
        this.weatherService = weatherService;
        this.settlementService = settlementService;
        this.routeOptimizerService = routeOptimizerService;
        this.hotelRecommendationService = hotelRecommendationService;
        this.destinationDiscoveryService = destinationDiscoveryService;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public TripDetailDto createTrip(User user, CreateTripRequest req) {
        LocalDate startDate = req.startDate() != null ? req.startDate() : LocalDate.now().plusDays(7);
        int days;
        LocalDate endDate;
        if (req.startDate() != null && req.endDate() != null) {
            if (req.endDate().isBefore(req.startDate())) {
                throw new IllegalArgumentException("End date must be on or after start date");
            }
            days = (int) Math.max(1, Math.min(14, ChronoUnit.DAYS.between(req.startDate(), req.endDate()) + 1));
            endDate = startDate.plusDays(days - 1);
        } else {
            days = req.days() != null ? Math.max(1, Math.min(14, req.days())) : 3;
            endDate = startDate.plusDays(days - 1);
        }

        List<String> hubs = normalizeHubs(req.selectedHubs(), req.destination());
        double stayShare = req.stayBudgetShare() != null
                ? Math.max(0.15, Math.min(0.65, req.stayBudgetShare()))
                : 0.40;

        AiTripPlanner planner = plannerRouter.resolve();
        AiTripPlanner.GeoPoint center = resolveCenter(planner, req.destination());

        Trip trip = new Trip();
        trip.setTitle(req.title());
        trip.setDestination(req.destination());
        trip.setLatitude(center.latitude());
        trip.setLongitude(center.longitude());
        trip.setDays(days);
        trip.setStartDate(startDate);
        trip.setEndDate(endDate);
        trip.setSelectedHubs(String.join(",", hubs));
        trip.setBudgetInr(req.budgetInr());
        trip.setStayBudgetShare(stayShare);
        trip.setPace(req.pace().toUpperCase());
        trip.setInterests(req.interests());
        trip.setAiProviderUsed(planner.getProviderName());
        trip.setCreatedBy(user);
        trip.setShareCode(generateShareCode());
        trip = tripRepository.save(trip);

        // Recommend per-night hotel stays matched to travel dates, hubs & stay budget share
        List<TripStay> stays = hotelRecommendationService.recommendStaysForTrip(
                trip, hubs, center.latitude(), center.longitude(), req.budgetInr() * stayShare);
        for (TripStay stay : stays) {
            stayRepository.save(stay);
        }
        double totalStayCost = stays.stream().mapToDouble(TripStay::getNightlyRateInr).sum();
        double remainingActivityBudget = Math.max(1000.0, req.budgetInr() - totalStayCost);

        var planned = planner.generateItinerary(
                req.destination(), days, remainingActivityBudget, req.pace(), req.interests(), false, startDate, hubs);
        if (!planned.isEmpty() && planned.get(0).latitude() != 0 && planned.get(0).longitude() != 0) {
            double avgLat = planned.stream().mapToDouble(AiTripPlanner.PlannedActivity::latitude).average().orElse(center.latitude());
            double avgLon = planned.stream().mapToDouble(AiTripPlanner.PlannedActivity::longitude).average().orElse(center.longitude());
            trip.setLatitude(avgLat);
            trip.setLongitude(avgLon);
            tripRepository.save(trip);
        }
        Map<Integer, Integer> dayCounter = new HashMap<>();
        for (var act : planned) {
            ItineraryItem item = new ItineraryItem();
            item.setTrip(trip);
            item.setDayNumber(act.dayNumber());
            item.setTimeSlot(act.timeSlot());
            item.setTitle(act.title());
            item.setDescription(act.description());
            item.setCategory(act.category());
            item.setLatitude(act.latitude());
            item.setLongitude(act.longitude());
            item.setEstimatedCostInr(act.estimatedCostInr());
            item.setIndoor(act.indoor());
            item.setSortOrder(dayCounter.merge(act.dayNumber(), 1, Integer::sum) - 1);
            item.setDurationMinutes(90);
            itemRepository.save(item);
        }
        recordActivity(trip, user.getFullName(), "TRIP_CREATED",
                "Created \"" + trip.getTitle() + "\" (" + startDate + " to " + endDate + ") with "
                        + planned.size() + " stops & " + stays.size() + " hotel night(s).");
        return getTripDetail(user, trip.getId());
    }

    @Transactional(readOnly = true)
    public ReplanPreviewDto previewReplan(Long tripId, ReplanRequest req) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
        double targetBudget = req.newBudgetInr() != null ? req.newBudgetInr() : trip.getBudgetInr();
        String targetPace = (req.newPace() != null && !req.newPace().isBlank())
                ? req.newPace().toUpperCase() : trip.getPace();
        List<String> hubs = (req.selectedHubs() != null && !req.selectedHubs().isEmpty())
                ? req.selectedHubs()
                : parseHubs(trip);

        List<ItineraryItem> currentItems = itemRepository.findByTripIdOrderByDayNumberAscSortOrderAscIdAsc(tripId);
        List<ItineraryItem> locked = currentItems.stream().filter(ItineraryItem::isLocked).toList();
        List<ItineraryItem> unlocked = currentItems.stream().filter(i -> !i.isLocked()).toList();

        List<TripStay> currentStays = stayRepository.findByTripIdOrderByDayNumberAscIdAsc(tripId);
        double currentStayCost = currentStays.stream().mapToDouble(TripStay::getNightlyRateInr).sum();
        double lockedStayCost = currentStays.stream().filter(TripStay::isLocked).mapToDouble(TripStay::getNightlyRateInr).sum();
        Set<Integer> lockedStayDays = currentStays.stream().filter(TripStay::isLocked).map(TripStay::getDayNumber).collect(Collectors.toSet());

        List<TripStay> candidateStays = hotelRecommendationService.recommendStaysForTrip(
                trip, hubs,
                trip.getLatitude() != null ? trip.getLatitude() : 28.6139,
                trip.getLongitude() != null ? trip.getLongitude() : 77.2090,
                targetBudget * trip.getStayBudgetShare()
        );
        List<TripStayDto> proposedStayDtos = new ArrayList<>();
        double proposedStayCost = lockedStayCost;
        for (TripStay s : currentStays) {
            if (s.isLocked()) {
                proposedStayDtos.add(toStayDto(s));
            }
        }
        for (TripStay cand : candidateStays) {
            if (!lockedStayDays.contains(cand.getDayNumber())) {
                proposedStayCost += cand.getNightlyRateInr();
                proposedStayDtos.add(toStayDto(cand));
            }
        }
        proposedStayDtos.sort(Comparator.comparingInt(TripStayDto::dayNumber));

        double lockedItemCost = locked.stream().mapToDouble(ItineraryItem::getEstimatedCostInr).sum();
        double currentActivityCost = currentItems.stream().mapToDouble(ItineraryItem::getEstimatedCostInr).sum();
        double currentTotalCost = currentActivityCost + currentStayCost;

        double remainingActivityBudget = Math.max(800.0, targetBudget - proposedStayCost);
        AiTripPlanner planner = plannerRouter.resolve();
        var proposed = planner.generateItinerary(
                trip.getDestination(), trip.getDays(), remainingActivityBudget, targetPace,
                trip.getInterests(), req.rainyDayFallback(), trip.getStartDate(), hubs);

        double proposedUnlockedItemCost = proposed.stream().mapToDouble(AiTripPlanner.PlannedActivity::estimatedCostInr).sum();
        double proposedTotalCost = Math.round((lockedItemCost + proposedUnlockedItemCost + proposedStayCost) * 100.0) / 100.0;
        double delta = Math.round((proposedTotalCost - currentTotalCost) * 100.0) / 100.0;

        String reason = req.rainyDayFallback()
                ? "Swaps outdoor activities for weather-safe indoor alternatives while keeping " + locked.size() + " locked stop(s)."
                : "Rebalances hotel stays + unlocked stops toward ₹" + Math.round(targetBudget) + " budget and " + targetPace + " pace.";

        List<ReplanDiffItemDto> removed = unlocked.stream()
                .map(i -> new ReplanDiffItemDto(i.getDayNumber(), i.getTimeSlot(), i.getTitle(),
                        i.getCategory(), i.getEstimatedCostInr(), i.isIndoor()))
                .toList();
        List<ReplanDiffItemDto> added = proposed.stream()
                .map(a -> new ReplanDiffItemDto(a.dayNumber(), a.timeSlot(), a.title(),
                        a.category(), a.estimatedCostInr(), a.indoor()))
                .toList();

        return new ReplanPreviewDto(
                reason, currentTotalCost, proposedTotalCost, delta, locked.size(),
                removed, added, currentStayCost, proposedStayCost, proposedStayDtos
        );
    }

    @Transactional
    public TripDetailDto replanTrip(User user, Long tripId, ReplanRequest req) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));

        if (req.newBudgetInr() != null) trip.setBudgetInr(req.newBudgetInr());
        if (req.newPace() != null && !req.newPace().isBlank()) trip.setPace(req.newPace().toUpperCase());
        if (req.selectedHubs() != null && !req.selectedHubs().isEmpty()) {
            trip.setSelectedHubs(String.join(",", req.selectedHubs()));
        }

        List<String> hubs = parseHubs(trip);
        AiTripPlanner planner = plannerRouter.resolve();
        trip.setAiProviderUsed(planner.getProviderName());
        tripRepository.save(trip);

        // Update unlocked hotel stays for the updated budget/hubs
        stayRepository.deleteByTripIdAndLockedFalse(tripId);
        List<TripStay> remainingLockedStays = stayRepository.findByTripIdOrderByDayNumberAscIdAsc(tripId);
        Set<Integer> lockedStayDays = remainingLockedStays.stream()
                .map(TripStay::getDayNumber)
                .collect(Collectors.toSet());
        List<TripStay> candidateStays = hotelRecommendationService.recommendStaysForTrip(
                trip, hubs,
                trip.getLatitude() != null ? trip.getLatitude() : 28.6139,
                trip.getLongitude() != null ? trip.getLongitude() : 77.2090,
                trip.getBudgetInr() * trip.getStayBudgetShare()
        );
        for (TripStay cand : candidateStays) {
            if (!lockedStayDays.contains(cand.getDayNumber())) {
                stayRepository.save(cand);
            }
        }

        double totalStayCost = stayRepository.findByTripIdOrderByDayNumberAscIdAsc(tripId).stream()
                .mapToDouble(TripStay::getNightlyRateInr).sum();
        double remainingActivityBudget = Math.max(800.0, trip.getBudgetInr() - totalStayCost);

        itemRepository.deleteByTripIdAndLockedFalse(tripId);
        var planned = planner.generateItinerary(
                trip.getDestination(), trip.getDays(), remainingActivityBudget,
                trip.getPace(), trip.getInterests(), req.rainyDayFallback(), trip.getStartDate(), hubs);

        Map<Integer, Integer> dayCounter = new HashMap<>();
        for (var act : planned) {
            ItineraryItem item = new ItineraryItem();
            item.setTrip(trip);
            item.setDayNumber(act.dayNumber());
            item.setTimeSlot(act.timeSlot());
            item.setTitle(act.title());
            item.setDescription(act.description());
            item.setCategory(act.category());
            item.setLatitude(act.latitude());
            item.setLongitude(act.longitude());
            item.setEstimatedCostInr(act.estimatedCostInr());
            item.setIndoor(act.indoor());
            item.setSortOrder(10 + dayCounter.merge(act.dayNumber(), 1, Integer::sum));
            item.setDurationMinutes(90);
            itemRepository.save(item);
        }

        String msg = req.rainyDayFallback()
                ? "Applied rainy-day indoor re-plan (locked stops preserved)."
                : "Re-planned hotels & itinerary toward ₹" + Math.round(trip.getBudgetInr()) + " budget.";
        recordActivity(trip, user.getFullName(), "TRIP_REPLANNED", msg);
        broadcastEvent(tripId, "TRIP_REPLANNED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional(readOnly = true)
    public List<HotelOptionDto> getStayAlternatives(Long tripId, int dayNumber) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
        List<TripStay> stays = stayRepository.findByTripIdOrderByDayNumberAscIdAsc(tripId);
        TripStay current = stays.stream().filter(s -> s.getDayNumber() == dayNumber).findFirst().orElse(null);

        List<String> hubs = parseHubs(trip);
        int nights = trip.getDays() > 1 ? trip.getDays() - 1 : 1;
        LocalDate checkIn = current != null
                ? current.getStayDate()
                : (trip.getStartDate() != null ? trip.getStartDate() : LocalDate.now().plusDays(7)).plusDays(dayNumber - 1);
        LocalDate checkOut = checkIn.plusDays(1);
        String hub = current != null ? current.getHubName() : hotelRecommendationService.assignHubForDay(dayNumber, nights, hubs);
        double targetNightly = Math.max(800.0, (trip.getBudgetInr() * trip.getStayBudgetShare()) / nights);

        double lat = current != null && current.getLatitude() != null
                ? current.getLatitude()
                : (trip.getLatitude() != null ? trip.getLatitude() : 28.6139);
        double lon = current != null && current.getLongitude() != null
                ? current.getLongitude()
                : (trip.getLongitude() != null ? trip.getLongitude() : 77.2090);

        return hotelRecommendationService.findHotelOptionsForDateAndBudget(
                trip.getDestination(), hub, lat, lon, checkIn, checkOut, targetNightly);
    }

    @Transactional
    public TripDetailDto selectStay(User user, Long tripId, Long stayId, SelectStayRequest req) {
        TripStay stay = stayRepository.findById(stayId)
                .orElseThrow(() -> new IllegalArgumentException("Stay not found: " + stayId));
        if (!stay.getTrip().getId().equals(tripId)) {
            throw new IllegalArgumentException("Stay does not belong to trip " + tripId);
        }

        stay.setHotelName(req.hotelName());
        stay.setHubName(req.hubName());
        if (req.address() != null) stay.setAddress(req.address());
        stay.setStarTier(req.starTier().toUpperCase());
        stay.setNightlyRateInr(req.nightlyRateInr());
        if (req.rating() > 0) stay.setRating(req.rating());
        if (req.amenities() != null) stay.setAmenities(req.amenities());
        if (req.latitude() != null) stay.setLatitude(req.latitude());
        if (req.longitude() != null) stay.setLongitude(req.longitude());
        if (req.bookingUrl() != null) stay.setBookingUrl(req.bookingUrl());
        if (req.pricingNotes() != null) stay.setPricingNotes(req.pricingNotes());
        if (req.source() != null) stay.setSource(req.source());
        stayRepository.save(stay);

        String msg = "Updated Night " + stay.getDayNumber() + " stay to \"" + stay.getHotelName() + "\" (₹"
                + Math.round(stay.getNightlyRateInr()) + "/night).";
        recordActivity(stay.getTrip(), user.getFullName(), "STAY_UPDATED", msg);
        broadcastEvent(tripId, "STAY_UPDATED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto toggleStayLock(User user, Long tripId, Long stayId) {
        TripStay stay = stayRepository.findById(stayId)
                .orElseThrow(() -> new IllegalArgumentException("Stay not found: " + stayId));
        if (!stay.getTrip().getId().equals(tripId)) {
            throw new IllegalArgumentException("Stay does not belong to trip " + tripId);
        }
        stay.setLocked(!stay.isLocked());
        stayRepository.save(stay);

        String msg = (stay.isLocked() ? "Locked" : "Unlocked") + " Night " + stay.getDayNumber()
                + " hotel \"" + stay.getHotelName() + "\".";
        recordActivity(stay.getTrip(), user.getFullName(), "STAY_LOCK_UPDATED", msg);
        broadcastEvent(tripId, "STAY_LOCK_UPDATED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto addItem(User user, Long tripId, AddItemRequest req) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
        List<ItineraryItem> existingDay = itemRepository.findByTripIdAndDayNumberOrderBySortOrderAscIdAsc(tripId, req.dayNumber());

        ItineraryItem item = new ItineraryItem();
        item.setTrip(trip);
        item.setDayNumber(req.dayNumber());
        item.setTimeSlot(req.timeSlot().toUpperCase());
        item.setTitle(req.title());
        item.setDescription(req.description());
        item.setCategory(req.category().toUpperCase());
        item.setLatitude(req.latitude() != null ? req.latitude() : trip.getLatitude());
        item.setLongitude(req.longitude() != null ? req.longitude() : trip.getLongitude());
        item.setEstimatedCostInr(req.estimatedCostInr());
        item.setIndoor(req.indoor());
        item.setSortOrder(existingDay.size());
        item.setDurationMinutes(req.durationMinutes() != null ? req.durationMinutes() : 90);
        item.setNotes(req.notes());
        itemRepository.save(item);

        String msg = "Added \"" + item.getTitle() + "\" to Day " + item.getDayNumber() + ".";
        recordActivity(trip, user.getFullName(), "ITEM_ADDED", msg);
        broadcastEvent(tripId, "ITEM_ADDED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto updateItem(User user, Long tripId, Long itemId, UpdateItemRequest req) {
        ItineraryItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Item not found: " + itemId));
        if (!item.getTrip().getId().equals(tripId)) {
            throw new IllegalArgumentException("Item does not belong to trip " + tripId);
        }

        if (req.dayNumber() != null) item.setDayNumber(req.dayNumber());
        if (req.timeSlot() != null && !req.timeSlot().isBlank()) item.setTimeSlot(req.timeSlot().toUpperCase());
        if (req.sortOrder() != null) item.setSortOrder(req.sortOrder());
        if (req.title() != null && !req.title().isBlank()) item.setTitle(req.title());
        if (req.description() != null) item.setDescription(req.description());
        if (req.category() != null && !req.category().isBlank()) item.setCategory(req.category().toUpperCase());
        if (req.estimatedCostInr() != null) item.setEstimatedCostInr(req.estimatedCostInr());
        if (req.indoor() != null) item.setIndoor(req.indoor());
        if (req.durationMinutes() != null) item.setDurationMinutes(req.durationMinutes());
        if (req.notes() != null) item.setNotes(req.notes());
        itemRepository.save(item);

        String msg = "Updated \"" + item.getTitle() + "\" (Day " + item.getDayNumber() + " · " + item.getTimeSlot() + ").";
        recordActivity(item.getTrip(), user.getFullName(), "ITEM_UPDATED", msg);
        broadcastEvent(tripId, "ITEM_UPDATED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto deleteItem(User user, Long tripId, Long itemId) {
        ItineraryItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Item not found: " + itemId));
        if (!item.getTrip().getId().equals(tripId)) {
            throw new IllegalArgumentException("Item does not belong to trip " + tripId);
        }
        String title = item.getTitle();
        Trip trip = item.getTrip();
        itemRepository.delete(item);

        String msg = "Removed \"" + title + "\" from the itinerary.";
        recordActivity(trip, user.getFullName(), "ITEM_DELETED", msg);
        broadcastEvent(tripId, "ITEM_DELETED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public RouteOptimizeResponse optimizeDayRoute(User user, Long tripId, int dayNumber) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
        List<ItineraryItem> dayItems = itemRepository.findByTripIdAndDayNumberOrderBySortOrderAscIdAsc(tripId, dayNumber);
        RouteOptimizerService.RouteResult result = routeOptimizerService.optimize(dayItems);

        List<ItineraryItem> ordered = result.ordered();
        for (int i = 0; i < ordered.size(); i++) {
            ItineraryItem item = ordered.get(i);
            item.setSortOrder(i);
            int slotIdx = Math.min(SLOT_ORDER.size() - 1,
                    (int) Math.floor((double) i * SLOT_ORDER.size() / Math.max(1, ordered.size())));
            item.setTimeSlot(SLOT_ORDER.get(slotIdx));
            itemRepository.save(item);
        }

        String msg = result.savedKm() > 0.05
                ? "Optimized Day " + dayNumber + " route — saved " + result.savedKm() + " km."
                : "Verified Day " + dayNumber + " route is already optimal.";
        recordActivity(trip, user.getFullName(), "DAY_OPTIMIZED", msg);
        broadcastEvent(tripId, "DAY_OPTIMIZED", user.getFullName(), msg);
        return new RouteOptimizeResponse(dayNumber, result.beforeKm(), result.afterKm(), result.savedKm(),
                getTripDetail(user, tripId));
    }

    @Transactional
    public TripDetailDto toggleVote(User user, Long tripId, Long itemId) {
        ItineraryItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Item not found: " + itemId));

        var existing = voteRepository.findByItemIdAndUserId(itemId, user.getId());
        String verb;
        if (existing.isPresent()) {
            voteRepository.delete(existing.get());
            item.setVoteCount(Math.max(0, item.getVoteCount() - 1));
            verb = "removed vote on";
        } else {
            voteRepository.save(new ItemVote(itemId, user.getId()));
            item.setVoteCount(item.getVoteCount() + 1);
            verb = "upvoted";
        }
        itemRepository.save(item);

        String msg = verb + " \"" + item.getTitle() + "\".";
        broadcastEvent(tripId, "VOTE_UPDATED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto toggleLock(User user, Long tripId, Long itemId) {
        ItineraryItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Item not found: " + itemId));
        item.setLocked(!item.isLocked());
        itemRepository.save(item);

        String msg = (item.isLocked() ? "Locked" : "Unlocked") + " \"" + item.getTitle() + "\".";
        recordActivity(item.getTrip(), user.getFullName(), "LOCK_UPDATED", msg);
        broadcastEvent(tripId, "LOCK_UPDATED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto addExpense(User user, Long tripId, AddExpenseRequest req) {
        if (expenseRepository.findByIdempotencyKey(req.idempotencyKey()).isPresent()) {
            return getTripDetail(user, tripId);
        }
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));

        TripExpense expense = new TripExpense();
        expense.setTrip(trip);
        expense.setPaidBy(user);
        expense.setDescription(req.description());
        expense.setAmountInr(req.amountInr());
        expense.setCategory(req.category() != null && !req.category().isBlank()
                ? req.category().toUpperCase() : "GENERAL");
        expense.setIdempotencyKey(req.idempotencyKey());
        expenseRepository.save(expense);

        String msg = "Logged ₹" + Math.round(expense.getAmountInr()) + " for \"" + expense.getDescription() + "\".";
        recordActivity(trip, user.getFullName(), "EXPENSE_ADDED", msg);
        broadcastEvent(tripId, "EXPENSE_ADDED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto toggleExpenseSettled(User user, Long tripId, Long expenseId) {
        TripExpense expense = expenseRepository.findById(expenseId)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found: " + expenseId));
        if (!expense.getTrip().getId().equals(tripId)) {
            throw new IllegalArgumentException("Expense does not belong to trip " + tripId);
        }
        expense.setSettled(!expense.isSettled());
        expenseRepository.save(expense);

        String msg = (expense.isSettled() ? "Marked settled: " : "Reopened: ") + "\"" + expense.getDescription() + "\".";
        recordActivity(expense.getTrip(), user.getFullName(), "EXPENSE_SETTLED", msg);
        broadcastEvent(tripId, "EXPENSE_SETTLED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto deleteExpense(User user, Long tripId, Long expenseId) {
        TripExpense expense = expenseRepository.findById(expenseId)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found: " + expenseId));
        if (!expense.getTrip().getId().equals(tripId)) {
            throw new IllegalArgumentException("Expense does not belong to trip " + tripId);
        }
        Trip trip = expense.getTrip();
        String desc = expense.getDescription();
        expenseRepository.delete(expense);

        String msg = "Removed expense \"" + desc + "\".";
        recordActivity(trip, user.getFullName(), "EXPENSE_DELETED", msg);
        broadcastEvent(tripId, "EXPENSE_DELETED", user.getFullName(), msg);
        return getTripDetail(user, tripId);
    }

    @Transactional(readOnly = true)
    public String exportTripIcs(Long tripId) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
        List<ItineraryItem> items = itemRepository.findByTripIdOrderByDayNumberAscSortOrderAscIdAsc(tripId);
        List<TripStay> stays = stayRepository.findByTripIdOrderByDayNumberAscIdAsc(tripId);
        LocalDate start = trip.getStartDate() != null ? trip.getStartDate() : LocalDate.now().plusDays(1);
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("yyyyMMdd");

        StringBuilder sb = new StringBuilder();
        sb.append("BEGIN:VCALENDAR\r\n");
        sb.append("VERSION:2.0\r\n");
        sb.append("PRODID:-//TripSync AI//Itinerary Export//EN\r\n");
        sb.append("X-WR-CALNAME:").append(escapeIcs(trip.getTitle())).append("\r\n");

        for (ItineraryItem item : items) {
            LocalDate day = start.plusDays(Math.max(0, item.getDayNumber() - 1));
            String dateStr = day.format(fmt);
            String startTime = switch (item.getTimeSlot()) {
                case "MORNING" -> "093000";
                case "EVENING" -> "180000";
                default -> "133000";
            };
            String endTime = switch (item.getTimeSlot()) {
                case "MORNING" -> "113000";
                case "EVENING" -> "200000";
                default -> "153000";
            };
            sb.append("BEGIN:VEVENT\r\n");
            sb.append("UID:tripsync-").append(tripId).append("-").append(item.getId()).append("@tripsync.ai\r\n");
            sb.append("DTSTART:").append(dateStr).append("T").append(startTime).append("\r\n");
            sb.append("DTEND:").append(dateStr).append("T").append(endTime).append("\r\n");
            sb.append("SUMMARY:").append(escapeIcs(item.getTitle())).append("\r\n");
            String desc = (item.getDescription() != null ? item.getDescription() : "")
                    + " | Est. ₹" + Math.round(item.getEstimatedCostInr());
            sb.append("DESCRIPTION:").append(escapeIcs(desc)).append("\r\n");
            sb.append("LOCATION:").append(escapeIcs(trip.getDestination())).append("\r\n");
            sb.append("END:VEVENT\r\n");
        }

        for (TripStay stay : stays) {
            String dateStr = stay.getStayDate().format(fmt);
            sb.append("BEGIN:VEVENT\r\n");
            sb.append("UID:tripsync-stay-").append(tripId).append("-").append(stay.getId()).append("@tripsync.ai\r\n");
            sb.append("DTSTART:").append(dateStr).append("T203000\r\n");
            sb.append("DTEND:").append(dateStr).append("T213000\r\n");
            sb.append("SUMMARY:Hotel Check-in: ").append(escapeIcs(stay.getHotelName())).append("\r\n");
            sb.append("DESCRIPTION:").append(escapeIcs(stay.getHubName() + " · ₹" + Math.round(stay.getNightlyRateInr()) + "/night | " + stay.getPricingNotes())).append("\r\n");
            sb.append("LOCATION:").append(escapeIcs(stay.getAddress() != null ? stay.getAddress() : stay.getHubName())).append("\r\n");
            sb.append("END:VEVENT\r\n");
        }

        sb.append("END:VCALENDAR\r\n");
        return sb.toString();
    }

    @Transactional(readOnly = true)
    public List<TripDetailDto> listTrips(User user) {
        String email = user.getEmail() != null ? user.getEmail().toLowerCase() : "";
        List<Trip> trips = ("rohan@tripsync.ai".equals(email) || "ananya@tripsync.ai".equals(email))
                ? tripRepository.findByCreatedByEmailInOrderByCreatedAtDesc(List.of("rohan@tripsync.ai", "ananya@tripsync.ai"))
                : tripRepository.findByCreatedByIdOrderByCreatedAtDesc(user.getId());
        return trips.stream()
                .map(t -> buildTripDetail(t, user))
                .toList();
    }

    @Transactional(readOnly = true)
    public TripDetailDto getTripDetail(User user, Long tripId) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
        return buildTripDetail(trip, user);
    }

    @Transactional
    public TripDetailDto getSharedTrip(String shareCode) {
        Trip trip = tripRepository.findByShareCode(shareCode)
                .orElseThrow(() -> new IllegalArgumentException("Shared trip not found"));
        return buildTripDetail(trip, null);
    }

    private TripDetailDto buildTripDetail(Trip trip, User viewer) {
        if (trip.getShareCode() == null || trip.getShareCode().isBlank()) {
            trip.setShareCode(generateShareCode());
            tripRepository.save(trip);
        }

        LocalDate startDate = trip.getStartDate() != null ? trip.getStartDate() : LocalDate.now().plusDays(7);
        LocalDate endDate = trip.getEndDate() != null ? trip.getEndDate() : startDate.plusDays(Math.max(0, trip.getDays() - 1));
        List<String> hubs = parseHubs(trip);

        List<ItineraryItem> items = itemRepository.findByTripIdOrderByDayNumberAscSortOrderAscIdAsc(trip.getId());
        List<TripStay> stays = stayRepository.findByTripIdOrderByDayNumberAscIdAsc(trip.getId());
        Set<Long> myVotes = viewer == null ? Set.of() : voteRepository.findByUserId(viewer.getId()).stream()
                .map(ItemVote::getItemId)
                .collect(Collectors.toSet());

        List<ItineraryItemDto> itemDtos = items.stream()
                .map(i -> new ItineraryItemDto(
                        i.getId(), i.getDayNumber(), i.getTimeSlot(), i.getTitle(),
                        i.getDescription(), i.getCategory(), i.getLatitude(), i.getLongitude(),
                        i.getEstimatedCostInr(), i.isIndoor(), i.getVoteCount(), i.isLocked(),
                        myVotes.contains(i.getId()), i.getSortOrder(), i.getDurationMinutes(),
                        i.getNotes(), i.getVersion()
                ))
                .toList();

        List<TripStayDto> stayDtos = stays.stream().map(this::toStayDto).toList();

        double totalActivityCost = items.stream().mapToDouble(ItineraryItem::getEstimatedCostInr).sum();
        double totalStayCost = stays.stream().mapToDouble(TripStay::getNightlyRateInr).sum();
        double totalEst = totalActivityCost + totalStayCost;

        List<TripExpense> expenses = expenseRepository.findByTripIdOrderByCreatedAtDesc(trip.getId());
        double totalSpent = expenses.stream().mapToDouble(TripExpense::getAmountInr).sum();

        Map<String, Double> categoryTotals = new LinkedHashMap<>();
        for (TripExpense e : expenses) {
            String cat = (e.getCategory() == null || e.getCategory().isBlank()) ? "GENERAL" : e.getCategory();
            categoryTotals.merge(cat, e.getAmountInr(), Double::sum);
        }

        List<ExpenseDto> expenseDtos = expenses.stream()
                .map(e -> new ExpenseDto(
                        e.getId(), e.getPaidBy().getFullName(), e.getPaidBy().getEmail(),
                        e.getDescription(), e.getAmountInr(),
                        e.getCategory() != null ? e.getCategory() : "GENERAL",
                        e.isSettled(), e.getIdempotencyKey(), e.getCreatedAt()
                ))
                .toList();

        List<TripExpense> unsettled = expenses.stream().filter(e -> !e.isSettled()).toList();
        Map<Long, User> participantMap = new LinkedHashMap<>();
        if (trip.getCreatedBy() != null) {
            participantMap.put(trip.getCreatedBy().getId(), trip.getCreatedBy());
        }
        for (TripExpense e : expenses) {
            if (e.getPaidBy() != null) {
                participantMap.put(e.getPaidBy().getId(), e.getPaidBy());
            }
        }
        List<User> participants = new ArrayList<>(participantMap.values());
        List<SettlementDto> settlements = settlementService.computeSettlements(unsettled, participants);
        List<WeatherDayDto> weather = weatherService.getForecast(trip.getLatitude(), trip.getLongitude(), startDate, trip.getDays());

        Map<Integer, List<ItineraryItem>> byDay = items.stream()
                .collect(Collectors.groupingBy(ItineraryItem::getDayNumber, TreeMap::new, Collectors.toList()));
        List<DayRouteMetricDto> dayRoutes = new ArrayList<>();
        for (var entry : byDay.entrySet()) {
            double distKm = routeOptimizerService.totalDistanceKm(entry.getValue());
            dayRoutes.add(new DayRouteMetricDto(
                    entry.getKey(),
                    distKm,
                    routeOptimizerService.estimateTravelMinutes(distKm),
                    entry.getValue().size()
            ));
        }

        List<ActivityLogDto> recentActivity = activityLogRepository.findTop25ByTripIdOrderByCreatedAtDesc(trip.getId())
                .stream()
                .map(a -> new ActivityLogDto(a.getId(), a.getActorName(), a.getActionType(), a.getMessage(), a.getCreatedAt()))
                .toList();

        return new TripDetailDto(
                trip.getId(), trip.getTitle(), trip.getDestination(),
                trip.getLatitude(), trip.getLongitude(), trip.getDays(),
                startDate, endDate, hubs,
                trip.getBudgetInr(), totalEst, totalActivityCost, totalStayCost, totalSpent,
                trip.getPace(), trip.getInterests(),
                trip.getAiProviderUsed(), trip.getCreatedBy().getFullName(), trip.getShareCode(),
                trip.getVersion(), itemDtos, stayDtos, expenseDtos, settlements, categoryTotals,
                weather, dayRoutes, recentActivity
        );
    }

    private AiTripPlanner.GeoPoint resolveCenter(AiTripPlanner planner, String destination) {
        try {
            var explore = destinationDiscoveryService.exploreDestination(destination);
            return new AiTripPlanner.GeoPoint(explore.latitude(), explore.longitude());
        } catch (Exception e) {
            return planner.resolveDestinationCoords(destination);
        }
    }

    private List<String> normalizeHubs(List<String> requested, String destination) {
        if (requested != null && !requested.isEmpty()) {
            List<String> cleaned = requested.stream()
                    .filter(Objects::nonNull)
                    .map(String::trim)
                    .filter(s -> !s.isBlank())
                    .distinct()
                    .toList();
            if (!cleaned.isEmpty()) return cleaned;
        }
        return List.of(hotelRecommendationService.extractBaseDestination(destination));
    }

    private List<String> parseHubs(Trip trip) {
        if (trip.getSelectedHubs() != null && !trip.getSelectedHubs().isBlank()) {
            return Arrays.stream(trip.getSelectedHubs().split(","))
                    .map(String::trim)
                    .filter(s -> !s.isBlank())
                    .toList();
        }
        return List.of(hotelRecommendationService.extractBaseDestination(trip.getDestination()));
    }

    private TripStayDto toStayDto(TripStay s) {
        return new TripStayDto(
                s.getId(), s.getDayNumber(), s.getStayDate(), s.getCheckOutDate(),
                s.getHubName(), s.getHotelName(), s.getAddress(), s.getStarTier(),
                s.getNightlyRateInr(), s.getRating(), s.getAmenities(),
                s.getLatitude(), s.getLongitude(), s.getBookingUrl(),
                s.getPricingNotes(), s.getSource(), s.isLocked()
        );
    }

    private void recordActivity(Trip trip, String actorName, String actionType, String message) {
        activityLogRepository.save(new TripActivityLog(trip, actorName, actionType, message));
    }

    private void broadcastEvent(Long tripId, String type, String actorName, String message) {
        try {
            TripEventDto evt = new TripEventDto(type, tripId, actorName, message, Instant.now());
            messagingTemplate.convertAndSend("/topic/trips/" + tripId, evt);
        } catch (Exception ignored) {}
    }

    private String generateShareCode() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
    }

    private String escapeIcs(String s) {
        if (s == null) return "";
        return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n");
    }
}
