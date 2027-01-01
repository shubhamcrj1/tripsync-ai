package com.tripsync.security;

import com.tripsync.domain.User;
import com.tripsync.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.IOException;
import java.util.UUID;

@Component
public class OAuth2SuccessHandler extends SimpleUrlAuthenticationSuccessHandler {

    private final UserRepository userRepository;
    private final JwtService jwtService;
    private final String frontendRedirectUri;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public OAuth2SuccessHandler(
            UserRepository userRepository,
            JwtService jwtService,
            @Value("${tripsync.oauth2.frontend-redirect-uri:http://localhost:5174}") String frontendRedirectUri
    ) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.frontendRedirectUri = frontendRedirectUri;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException {
        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();
        String email = oauthUser.getAttribute("email");
        String name = oauthUser.getAttribute("name");
        if (email == null || email.isBlank()) {
            response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Google account email not provided");
            return;
        }

        String normalizedEmail = email.toLowerCase();
        User user = userRepository.findByEmail(normalizedEmail).orElseGet(() ->
                userRepository.save(new User(
                        normalizedEmail,
                        encoder.encode(UUID.randomUUID().toString()),
                        name != null && !name.isBlank() ? name : normalizedEmail
                ))
        );

        String token = jwtService.generateToken(user.getId(), user.getEmail());
        String targetUrl = UriComponentsBuilder.fromUriString(frontendRedirectUri)
                .queryParam("oauth_token", token)
                .queryParam("uid", user.getId())
                .queryParam("email", user.getEmail())
                .queryParam("name", user.getFullName())
                .build()
                .encode()
                .toUriString();

        getRedirectStrategy().sendRedirect(request, response, targetUrl);
    }
}
