package com.tripsync.config;

import com.tripsync.domain.User;
import com.tripsync.dto.TripDtos.AddExpenseRequest;
import com.tripsync.dto.TripDtos.CreateTripRequest;
import com.tripsync.repository.UserRepository;
import com.tripsync.service.TripService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DemoDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TripService tripService;

    public DemoDataSeeder(UserRepository userRepository, PasswordEncoder passwordEncoder, TripService tripService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.tripService = tripService;
    }

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) return;

        User rohan = userRepository.save(new User(
                "rohan@tripsync.ai",
                passwordEncoder.encode("password123"),
                "Rohan Mehta"
        ));
        User ananya = userRepository.save(new User(
                "ananya@tripsync.ai",
                passwordEncoder.encode("password123"),
                "Ananya Verma"
        ));

        var trip = tripService.createTrip(rohan, new CreateTripRequest(
                "Tokyo & Shibuya Food + Culture Sprint",
                "Tokyo, Japan",
                3,
                java.time.LocalDate.now().plusDays(10),
                java.time.LocalDate.now().plusDays(12),
                45000,
                "BALANCED",
                "Ramen, Shrines, Tech Districts, Coffee",
                java.util.List.of("Shibuya & Shinjuku", "Asakusa & Ueno"),
                0.40
        ));

        tripService.addExpense(rohan, trip.id(), new AddExpenseRequest(
                "Boutique Hotel Deposit (3 Nights)", 18000, "seed-exp-1", "STAY"
        ));
        tripService.addExpense(ananya, trip.id(), new AddExpenseRequest(
                "Shinkansen & Suica Transit Passes", 6400, "seed-exp-2", "TRANSPORT"
        ));
    }
}
