package com.tripsync.service;

import com.tripsync.ai.AiTripPlanner;
import com.tripsync.ai.AiTripPlannerRouter;
import com.tripsync.domain.*;
import com.tripsync.dto.TripDtos.*;
import com.tripsync.repository.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class TripService {

    private final TripRepository tripRepository;
    private final ItineraryItemRepository itemRepository;
    private final ItemVoteRepository voteRepository;
    private final TripExpenseRepository expenseRepository;
    private final UserRepository userRepository;
    private final AiTripPlannerRouter plannerRouter;
    private final WeatherService weatherService;
    private final ExpenseSettlementService settlementService;
    private final SimpMessagingTemplate messagingTemplate;

    public TripService(
            TripRepository tripRepository,
            ItineraryItemRepository itemRepository,
            ItemVoteRepository voteRepository,
            TripExpenseRepository expenseRepository,
            UserRepository userRepository,
            AiTripPlannerRouter plannerRouter,
            WeatherService weatherService,
            ExpenseSettlementService settlementService,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.tripRepository = tripRepository;
        this.itemRepository = itemRepository;
        this.voteRepository = voteRepository;
        this.expenseRepository = expenseRepository;
        this.userRepository = userRepository;
        this.plannerRouter = plannerRouter;
        this.weatherService = weatherService;
        this.settlementService = settlementService;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public TripDetailDto createTrip(User user, CreateTripRequest req) {
        AiTripPlanner planner = plannerRouter.resolve();
        AiTripPlanner.GeoPoint center = planner.resolveDestinationCoords(req.destination());

        Trip trip = new Trip();
        trip.setTitle(req.title());
        trip.setDestination(req.destination());
        trip.setLatitude(center.latitude());
        trip.setLongitude(center.longitude());
        trip.setDays(req.days());
        trip.setBudgetInr(req.budgetInr());
        trip.setPace(req.pace().toUpperCase());
        trip.setInterests(req.interests());
        trip.setAiProviderUsed(planner.getProviderName());
        trip.setCreatedBy(user);
        trip = tripRepository.save(trip);

        var planned = planner.generateItinerary(
                req.destination(), req.days(), req.budgetInr(), req.pace(), req.interests(), false);
        if (!planned.isEmpty() && planned.get(0).latitude() != 0 && planned.get(0).longitude() != 0) {
            double avgLat = planned.stream().mapToDouble(AiTripPlanner.PlannedActivity::latitude).average().orElse(center.latitude());
            double avgLon = planned.stream().mapToDouble(AiTripPlanner.PlannedActivity::longitude).average().orElse(center.longitude());
            trip.setLatitude(avgLat);
            trip.setLongitude(avgLon);
            tripRepository.save(trip);
        }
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
            itemRepository.save(item);
        }
        return getTripDetail(user, trip.getId());
    }

    @Transactional
    public TripDetailDto replanTrip(User user, Long tripId, ReplanRequest req) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));

        if (req.newBudgetInr() != null) trip.setBudgetInr(req.newBudgetInr());
        if (req.newPace() != null && !req.newPace().isBlank()) trip.setPace(req.newPace().toUpperCase());

        AiTripPlanner planner = plannerRouter.resolve();
        trip.setAiProviderUsed(planner.getProviderName());
        tripRepository.save(trip);

        // Keep locked items; replace unlocked items with re-planned schedule
        itemRepository.deleteByTripIdAndLockedFalse(tripId);
        var planned = planner.generateItinerary(
                trip.getDestination(), trip.getDays(), trip.getBudgetInr(),
                trip.getPace(), trip.getInterests(), req.rainyDayFallback());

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
            itemRepository.save(item);
        }

        TripDetailDto detail = getTripDetail(user, tripId);
        broadcastUpdate(tripId, "TRIP_REPLANNED");
        return detail;
    }

    @Transactional
    public TripDetailDto addItem(User user, Long tripId, AddItemRequest req) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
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
        itemRepository.save(item);

        broadcastUpdate(tripId, "ITEM_ADDED");
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto toggleVote(User user, Long tripId, Long itemId) {
        ItineraryItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Item not found: " + itemId));

        var existing = voteRepository.findByItemIdAndUserId(itemId, user.getId());
        if (existing.isPresent()) {
            voteRepository.delete(existing.get());
            item.setVoteCount(Math.max(0, item.getVoteCount() - 1));
        } else {
            voteRepository.save(new ItemVote(itemId, user.getId()));
            item.setVoteCount(item.getVoteCount() + 1);
        }
        itemRepository.save(item);

        broadcastUpdate(tripId, "VOTE_UPDATED");
        return getTripDetail(user, tripId);
    }

    @Transactional
    public TripDetailDto toggleLock(User user, Long tripId, Long itemId) {
        ItineraryItem item = itemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Item not found: " + itemId));
        item.setLocked(!item.isLocked());
        itemRepository.save(item);
        broadcastUpdate(tripId, "LOCK_UPDATED");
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
        expense.setIdempotencyKey(req.idempotencyKey());
        expenseRepository.save(expense);

        broadcastUpdate(tripId, "EXPENSE_ADDED");
        return getTripDetail(user, tripId);
    }

    @Transactional(readOnly = true)
    public List<TripDetailDto> listTrips(User user) {
        return tripRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(t -> getTripDetail(user, t.getId()))
                .toList();
    }

    @Transactional(readOnly = true)
    public TripDetailDto getTripDetail(User user, Long tripId) {
        Trip trip = tripRepository.findById(tripId)
                .orElseThrow(() -> new IllegalArgumentException("Trip not found: " + tripId));
        List<ItineraryItem> items = itemRepository.findByTripIdOrderByDayNumberAscIdAsc(tripId);
        Set<Long> myVotes = voteRepository.findByUserId(user.getId()).stream()
                .map(ItemVote::getItemId)
                .collect(Collectors.toSet());

        List<ItineraryItemDto> itemDtos = items.stream()
                .map(i -> new ItineraryItemDto(
                        i.getId(), i.getDayNumber(), i.getTimeSlot(), i.getTitle(),
                        i.getDescription(), i.getCategory(), i.getLatitude(), i.getLongitude(),
                        i.getEstimatedCostInr(), i.isIndoor(), i.getVoteCount(), i.isLocked(),
                        myVotes.contains(i.getId()), i.getVersion()
                ))
                .toList();

        double totalEst = items.stream().mapToDouble(ItineraryItem::getEstimatedCostInr).sum();
        List<TripExpense> expenses = expenseRepository.findByTripIdOrderByCreatedAtDesc(tripId);
        List<ExpenseDto> expenseDtos = expenses.stream()
                .map(e -> new ExpenseDto(
                        e.getId(), e.getPaidBy().getFullName(), e.getPaidBy().getEmail(),
                        e.getDescription(), e.getAmountInr(), e.getIdempotencyKey(), e.getCreatedAt()
                ))
                .toList();

        List<User> participants = userRepository.findAll();
        List<SettlementDto> settlements = settlementService.computeSettlements(expenses, participants);
        List<WeatherDayDto> weather = weatherService.getForecast(trip.getLatitude(), trip.getLongitude(), trip.getDays());

        return new TripDetailDto(
                trip.getId(), trip.getTitle(), trip.getDestination(),
                trip.getLatitude(), trip.getLongitude(), trip.getDays(),
                trip.getBudgetInr(), totalEst, trip.getPace(), trip.getInterests(),
                trip.getAiProviderUsed(), trip.getCreatedBy().getFullName(), trip.getVersion(),
                itemDtos, expenseDtos, settlements, weather
        );
    }

    private void broadcastUpdate(Long tripId, String eventType) {
        try {
            messagingTemplate.convertAndSend("/topic/trips/" + tripId, eventType);
        } catch (Exception ignored) {}
    }
}
