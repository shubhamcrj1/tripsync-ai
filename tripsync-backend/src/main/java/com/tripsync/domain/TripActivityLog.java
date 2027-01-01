package com.tripsync.domain;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "trip_activity_logs")
public class TripActivityLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @Column(name = "actor_name", nullable = false, length = 120)
    private String actorName;

    @Column(name = "action_type", nullable = false, length = 60)
    private String actionType;

    @Column(nullable = false, length = 320)
    private String message;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public TripActivityLog() {}

    public TripActivityLog(Trip trip, String actorName, String actionType, String message) {
        this.trip = trip;
        this.actorName = actorName;
        this.actionType = actionType;
        this.message = message;
    }

    public Long getId() { return id; }
    public Trip getTrip() { return trip; }
    public String getActorName() { return actorName; }
    public String getActionType() { return actionType; }
    public String getMessage() { return message; }
    public Instant getCreatedAt() { return createdAt; }
}
