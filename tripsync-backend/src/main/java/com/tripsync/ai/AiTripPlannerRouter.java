package com.tripsync.ai;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class AiTripPlannerRouter {

    private final String mode;
    private final GeminiTripPlanner geminiTripPlanner;
    private final MockSmartTripPlanner mockSmartTripPlanner;

    public AiTripPlannerRouter(
            @Value("${tripsync.ai.provider:auto}") String mode,
            GeminiTripPlanner geminiTripPlanner,
            MockSmartTripPlanner mockSmartTripPlanner
    ) {
        this.mode = mode;
        this.geminiTripPlanner = geminiTripPlanner;
        this.mockSmartTripPlanner = mockSmartTripPlanner;
    }

    public AiTripPlanner resolve() {
        if ("mock".equalsIgnoreCase(mode)) return mockSmartTripPlanner;
        if (geminiTripPlanner.isAvailable()) return geminiTripPlanner;
        return mockSmartTripPlanner;
    }
}
