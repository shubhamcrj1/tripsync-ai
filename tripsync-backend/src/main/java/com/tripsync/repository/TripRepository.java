package com.tripsync.repository;

import com.tripsync.domain.Trip;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface TripRepository extends JpaRepository<Trip, Long> {
    List<Trip> findAllByOrderByCreatedAtDesc();
}
