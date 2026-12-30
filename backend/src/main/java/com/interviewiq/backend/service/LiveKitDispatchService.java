
package com.interviewiq.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.jwk.source.ImmutableSecret;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class LiveKitDispatchService {

    private final String serverUrl;
    private final String apiKey;
    private final JwtEncoder jwtEncoder;
    private final ObjectMapper objectMapper;

    private final HttpClient httpClient = HttpClient.newHttpClient();

    private static final String AGENT_NAME = "interviewiq-agent";

    public LiveKitDispatchService(
            @Value("${livekit.url}") String serverUrl,
            @Value("${livekit.api-key}") String apiKey,
            @Value("${livekit.api-secret}") String apiSecret,
            ObjectMapper objectMapper
    ) {
        this.serverUrl = serverUrl;
        this.apiKey = apiKey;
        this.objectMapper = objectMapper;

        SecretKey key = new SecretKeySpec(
                apiSecret.getBytes(StandardCharsets.UTF_8),
                "HmacSHA256"
        );

        this.jwtEncoder = new NimbusJwtEncoder(
                new ImmutableSecret<>(key)
        );
    }
    

    // MODULE 1: Existing technical interview dispatch
    public void dispatchAgent(
            String roomName,
            Long userId,
            Long interviewSessionId,
            String subject,
            String difficulty,
            Integer questionCount,
            Integer durationMinutes,
            List<String> questions
    ) {
        Map<String, Object> metadata = new HashMap<>();

        metadata.put("interviewMode", "TECHNICAL");
        metadata.put("userId", userId);
        metadata.put("interviewSessionId", interviewSessionId);
        metadata.put("subject", subject);
        metadata.put("difficulty", difficulty);
        metadata.put("questionCount", questionCount);
        metadata.put("durationMinutes", durationMinutes);
        metadata.put("questions", questions);

        dispatch(roomName, metadata, interviewSessionId);
    }

    // MODULE 4: Project Coach voice interview dispatch
    public void dispatchProjectCoachAgent(
            String roomName,
            Long userId,
            Long projectInterviewSessionId,
            String projectName,
            String projectDescription,
            List<String> technologies,
            String difficulty,
            Integer questionCount,
            String firstQuestion
    ) {
        Map<String, Object> metadata = new HashMap<>();

        metadata.put("interviewMode", "PROJECT_COACH");
        metadata.put("userId", userId);
        metadata.put("projectInterviewSessionId", projectInterviewSessionId);

        metadata.put("projectName", projectName);
        metadata.put("projectDescription", projectDescription);
        metadata.put("technologies", technologies);

        metadata.put("difficulty", difficulty);
        metadata.put("questionCount", questionCount);
        metadata.put("firstQuestion", firstQuestion);

        dispatch(roomName, metadata, projectInterviewSessionId);
    }

    // Shared LiveKit dispatch implementation
    private void dispatch(
            String roomName,
            Map<String, Object> metadata,
            Long sessionId
    ) {
        try {
            String adminToken = generateAdminToken(roomName);

            Map<String, Object> dispatchRequest = Map.of(
                    "agent_name", AGENT_NAME,
                    "room", roomName,
                    "metadata", objectMapper.writeValueAsString(metadata)
            );

            String body = objectMapper.writeValueAsString(dispatchRequest);

            String baseUrl = serverUrl
                    .replaceFirst("^wss://", "https://")
                    .replaceFirst("^ws://", "http://");

            String endpoint = baseUrl
                    + "/twirp/livekit.AgentDispatchService/CreateDispatch";

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint))
                    .header("Authorization", "Bearer " + adminToken)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();

            HttpResponse<String> response = httpClient.send(
                    request,
                    HttpResponse.BodyHandlers.ofString()
            );

            if (response.statusCode() < 200 ||
                    response.statusCode() >= 300) {

                throw new IllegalStateException(
                        "LiveKit dispatch failed: " + response.body()
                );
            }

            System.out.println(
                    "InterviewIQ agent dispatched successfully for session: "
                            + sessionId
                            + ", mode: "
                            + metadata.get("interviewMode")
            );

        } catch (InterruptedException exception) {

            Thread.currentThread().interrupt();

            throw new IllegalStateException(
                    "LiveKit dispatch was interrupted", exception
            );

        } catch (Exception exception) {

            throw new IllegalStateException(
                    "Unable to dispatch InterviewIQ agent", exception
            );
        }
    }

    private String generateAdminToken(String roomName) {

        Instant now = Instant.now();

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(apiKey)
                .subject("interviewiq-server")
                .issuedAt(now)
                .expiresAt(now.plusSeconds(60))
                .claim(
                        "video",
                        Map.of(
                                "roomAdmin", true,
                                "room", roomName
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
