package com.tripsync.domain;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(name = "trip_stays")
public class TripStay {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "trip_id", nullable = false)
    private Trip trip;

    @Column(nullable = false)
    private int dayNumber;

    @Column(nullable = false)
    private LocalDate stayDate;

    @Column(nullable = false)
    private LocalDate checkOutDate;

    @Column(nullable = false, length = 120)
    private String hubName;

    @Column(nullable = false, length = 200)
    private String hotelName;

    @Column(length = 300)
    private String address;

    @Column(nullable = false, length = 30)
    private String starTier; // BUDGET | MID_RANGE | BOUTIQUE | LUXURY

    @Column(nullable = false)
    private double nightlyRateInr;

    @Column(nullable = false)
    private double rating = 4.2;

    @Column(length = 300)
    private String amenities;

    private Double latitude;
    private Double longitude;

    @Column(length = 600)
    private String bookingUrl;

    @Column(length = 400)
    private String pricingNotes;

    @Column(length = 60)
    private String source = "CURATED_DYNAMIC";

    @Column(nullable = false)
    private boolean locked = false;

    public Long getId() { return id; }
    public Trip getTrip() { return trip; }
    public void setTrip(Trip trip) { this.trip = trip; }
    public int getDayNumber() { return dayNumber; }
    public void setDayNumber(int dayNumber) { this.dayNumber = dayNumber; }
    public LocalDate getStayDate() { return stayDate; }
    public void setStayDate(LocalDate stayDate) { this.stayDate = stayDate; }
    public LocalDate getCheckOutDate() { return checkOutDate; }
    public void setCheckOutDate(LocalDate checkOutDate) { this.checkOutDate = checkOutDate; }
    public String getHubName() { return hubName; }
    public void setHubName(String hubName) { this.hubName = hubName; }
    public String getHotelName() { return hotelName; }
    public void setHotelName(String hotelName) { this.hotelName = hotelName; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getStarTier() { return starTier; }
    public void setStarTier(String starTier) { this.starTier = starTier; }
    public double getNightlyRateInr() { return nightlyRateInr; }
    public void setNightlyRateInr(double nightlyRateInr) { this.nightlyRateInr = nightlyRateInr; }
    public double getRating() { return rating; }
    public void setRating(double rating) { this.rating = rating; }
    public String getAmenities() { return amenities; }
    public void setAmenities(String amenities) { this.amenities = amenities; }
    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }
    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }
    public String getBookingUrl() { return bookingUrl; }
    public void setBookingUrl(String bookingUrl) { this.bookingUrl = bookingUrl; }
    public String getPricingNotes() { return pricingNotes; }
    public void setPricingNotes(String pricingNotes) { this.pricingNotes = pricingNotes; }
    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }
    public boolean isLocked() { return locked; }
    public void setLocked(boolean locked) { this.locked = locked; }
}
