package com.tripsync.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "trips")
public class Trip {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false, length = 160)
    private String destination;

    private Double latitude;
    private Double longitude;

    @Column(nullable = false)
    private int days;

    private LocalDate startDate;

    private LocalDate endDate;

    @Column(length = 600)
    private String selectedHubs;

    @Column(nullable = false)
    private double budgetInr;

    @Column(nullable = false)
    private double stayBudgetShare = 0.40;

    @Column(nullable = false, length = 30)
    private String pace = "BALANCED"; // RELAXED | BALANCED | PACKED

    @Column(length = 400)
    private String interests;

    @Column(name = "ai_provider_used", length = 60)
    private String aiProviderUsed;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "created_by_id")
    private User createdBy;

    @Column(name = "share_code", unique = true, length = 16)
    private String shareCode;

    @Version
    @Column(nullable = false)
    private Long version = 0L;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getDestination() { return destination; }
    public void setDestination(String destination) { this.destination = destination; }
    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }
    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }
    public int getDays() { return days; }
    public void setDays(int days) { this.days = days; }
    public LocalDate getStartDate() { return startDate; }
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }
    public LocalDate getEndDate() { return endDate; }
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }
    public String getSelectedHubs() { return selectedHubs; }
    public void setSelectedHubs(String selectedHubs) { this.selectedHubs = selectedHubs; }
    public double getBudgetInr() { return budgetInr; }
    public void setBudgetInr(double budgetInr) { this.budgetInr = budgetInr; }
    public double getStayBudgetShare() { return stayBudgetShare; }
    public void setStayBudgetShare(double stayBudgetShare) { this.stayBudgetShare = stayBudgetShare; }
    public String getPace() { return pace; }
    public void setPace(String pace) { this.pace = pace; }
    public String getInterests() { return interests; }
    public void setInterests(String interests) { this.interests = interests; }
    public String getAiProviderUsed() { return aiProviderUsed; }
    public void setAiProviderUsed(String aiProviderUsed) { this.aiProviderUsed = aiProviderUsed; }
    public User getCreatedBy() { return createdBy; }
    public void setCreatedBy(User createdBy) { this.createdBy = createdBy; }
    public String getShareCode() { return shareCode; }
    public void setShareCode(String shareCode) { this.shareCode = shareCode; }
    public Long getVersion() { return version; }
    public Instant getCreatedAt() { return createdAt; }
}
