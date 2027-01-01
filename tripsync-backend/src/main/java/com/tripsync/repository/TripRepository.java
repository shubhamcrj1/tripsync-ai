package com.tripsync.repository;

import com.tripsync.domain.Trip;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TripRepository extends JpaRepository<Trip, Long> {
    List<Trip> findAllByOrderByCreatedAtDesc();
    List<Trip> findByCreatedByIdOrderByCreatedAtDesc(Long createdById);
    List<Trip> findByCreatedByEmailInOrderByCreatedAtDesc(List<String> emails);
    Optional<Trip> findByShareCode(String shareCode);
}
