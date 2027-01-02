package com.tripsync.repository;

import com.tripsync.domain.TripStay;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TripStayRepository extends JpaRepository<TripStay, Long> {
    List<TripStay> findByTripIdOrderByDayNumberAscIdAsc(Long tripId);
    void deleteByTripIdAndLockedFalse(Long tripId);
}
