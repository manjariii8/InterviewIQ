
package com.interviewiq.backend.service;

import com.interviewiq.backend.entity.ProjectInterviewSession;
import com.interviewiq.backend.entity.User;
import com.interviewiq.backend.repository.ProjectInterviewSessionRepository;
import com.interviewiq.backend.repository.UserRepository;
import com.interviewiq.backend.dto.LiveKitTokenResponse;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class ProjectCoachLiveKitService {

    private final UserRepository userRepository;
    private final ProjectInterviewSessionRepository sessionRepository;
    private final LiveKitDispatchService dispatchService;

    private final String serverUrl;
    private final String apiKey;
    private final JwtEncoder jwtEncoder;

    private List<String> parseTechnologies(String technologies) {
        if (technologies == null || technologies.isBlank()) {
            return Collections.emptyList();
        }

        return Arrays.stream(technologies.split(","))
                .map(String::trim)
                .filter(technology -> !technology.isEmpty())
                .collect(Collectors.toList());
    }

    public ProjectCoachLiveKitService(
            UserRepository userRepository,
            ProjectInterviewSessionRepository sessionRepository,
            LiveKitDispatchService dispatchService,
            @Value("${livekit.url}") String serverUrl,
            @Value("${livekit.api-key}") String apiKey,
            @Value("${livekit.api-secret}") String apiSecret
    ) {
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
        this.dispatchService = dispatchService;
        this.serverUrl = serverUrl;
        this.apiKey = apiKey;

        SecretKey key = new SecretKeySpec(
                apiSecret.getBytes(StandardCharsets.UTF_8),
                "HmacSHA256"
        );

        this.jwtEncoder = new NimbusJwtEncoder(
                new ImmutableSecret<>(key)
        );
    }

    public LiveKitTokenResponse createToken(
            String email,
            Long sessionId
    ) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found.")
                );

        ProjectInterviewSession session =
                sessionRepository.findByIdAndUser_Id(
                        sessionId,
                        user.getId()
                ).orElseThrow(() ->
                        new IllegalArgumentException(
                                "Project interview session not found."
                        )
                );

        if (!"ACTIVE".equalsIgnoreCase(session.getStatus())) {
            throw new IllegalStateException(
                    "This project interview session is not active."
            );
        }

        var project = session.getProject();

        String roomName = "project-coach-" + UUID.randomUUID();
        String identity = "user-" + user.getId();

        // Dispatch the existing InterviewIQ agent in Project Coach mode.
        dispatchService.dispatchProjectCoachAgent(
                roomName,
                user.getId(),
                session.getId(),
                project.getProjectName(),
                project.getDescription(),
                parseTechnologies(project.getTechnologies()),
                session.getDifficulty(),
                session.getTotalQuestions(),
                session.getCurrentQuestion()
        );

        String token = generateRoomToken(roomName, identity);

        return new LiveKitTokenResponse(
                serverUrl,
                token,
                roomName,
                identity,
                30
        );
    }

    private String generateRoomToken(
            String roomName,
            String identity
    ) {
        Instant now = Instant.now();

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(apiKey)
                .subject(identity)
                .issuedAt(now)
                .expiresAt(now.plusSeconds(3600))
                .claim(
                        "video",
                        Map.of(
                                "roomJoin", true,
                                "room", roomName,
                                "canPublish", true,
                                "canSubscribe", true
                        )
                )
                .build();

        JwsHeader header = JwsHeader
                .with(MacAlgorithm.HS256)
                .build();

        return jwtEncoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();
    }
}
