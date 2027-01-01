package com.tripsync.controller;

import com.tripsync.ai.AiTripPlannerRouter;
import com.tripsync.domain.User;
import com.tripsync.dto.TripDtos.AuthResponse;
import com.tripsync.dto.TripDtos.LoginRequest;
import com.tripsync.dto.TripDtos.RegisterRequest;
import com.tripsync.repository.UserRepository;
import com.tripsync.security.JwtService;
import jakarta.validation.Valid;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AiTripPlannerRouter plannerRouter;

    public AuthController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AiTripPlannerRouter plannerRouter
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.plannerRouter = plannerRouter;
    }

    @GetMapping("/system/health")
    public Map<String, Object> health() {
        return Map.of("status", "UP", "activeAiProvider", plannerRouter.resolve().getProviderName());
    }

    @PostMapping("/auth/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        String email = req.email().toLowerCase();
        if (userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("Email already registered");
        }
        User user = userRepository.save(new User(email, passwordEncoder.encode(req.password()), req.fullName()));
        return new AuthResponse(jwtService.generateToken(user.getId(), user.getEmail()),
                user.getId(), user.getEmail(), user.getFullName());
    }

    @PostMapping("/auth/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        User user = userRepository.findByEmail(req.email().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }
        return new AuthResponse(jwtService.generateToken(user.getId(), user.getEmail()),
                user.getId(), user.getEmail(), user.getFullName());
    }
}
