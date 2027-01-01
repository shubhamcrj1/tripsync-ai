package com.tripsync.repository;

import com.tripsync.domain.ItineraryItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ItineraryItemRepository extends JpaRepository<ItineraryItem, Long> {
    List<ItineraryItem> findByTripIdOrderByDayNumberAscIdAsc(Long tripId);
    List<ItineraryItem> findByTripIdOrderByDayNumberAscSortOrderAscIdAsc(Long tripId);
    List<ItineraryItem> findByTripIdAndDayNumberOrderBySortOrderAscIdAsc(Long tripId, int dayNumber);
    void deleteByTripIdAndLockedFalse(Long tripId);
}
