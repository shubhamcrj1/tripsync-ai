package com.tripsync.repository;

import com.tripsync.domain.TripActivityLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TripActivityLogRepository extends JpaRepository<TripActivityLog, Long> {
    List<TripActivityLog> findTop25ByTripIdOrderByCreatedAtDesc(Long tripId);
}
