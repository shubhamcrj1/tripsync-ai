package com.tripsync.repository;

import com.tripsync.domain.TripExpense;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TripExpenseRepository extends JpaRepository<TripExpense, Long> {
    List<TripExpense> findByTripIdOrderByCreatedAtDesc(Long tripId);
    Optional<TripExpense> findByIdempotencyKey(String idempotencyKey);
}
