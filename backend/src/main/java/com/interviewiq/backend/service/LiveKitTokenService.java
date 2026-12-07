
package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.LiveKitTokenResponse;
import com.interviewiq.backend.entity.User;
import com.interviewiq.backend.entity.InterviewSession;
import com.interviewiq.backend.entity.InterviewQuestion;
import com.interviewiq.backend.repository.InterviewSessionRepository;
import com.interviewiq.backend.repository.InterviewQuestionRepository;
import com.interviewiq.backend.repository.UserRepository;

import com.nimbusds.jose.jwk.source.ImmutableSecret;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
public class LiveKitTokenService {

    private final UserRepository userRepository;
    private final InterviewSessionRepository interviewSessionRepository;
    private final InterviewQuestionRepository questionRepository;
    private final LiveKitDispatchService dispatchService;
    private final JwtEncoder liveKitJwtEncoder;

    private final String serverUrl;
    private final String apiKey;
    private final long expirationSeconds;

    public LiveKitTokenService(
            UserRepository userRepository,
            InterviewSessionRepository interviewSessionRepository,
            InterviewQuestionRepository questionRepository,
            LiveKitDispatchService dispatchService,
            @Value("${livekit.url}") String serverUrl,
            @Value("${livekit.api-key}") String apiKey,
            @Value("${livekit.api-secret}") String apiSecret,
            @Value("${livekit.token-expiration-seconds:900}")
            long expirationSeconds
    ) {

        this.userRepository = userRepository;
        this.interviewSessionRepository = interviewSessionRepository;
        this.questionRepository = questionRepository;
        this.dispatchService = dispatchService;

        this.serverUrl = serverUrl;
        this.apiKey = apiKey;
        this.expirationSeconds = expirationSeconds;

        SecretKey key = new SecretKeySpec(
                apiSecret.getBytes(
                        java.nio.charset.StandardCharsets.UTF_8
                ),
                "HmacSHA256"
        );

        this.liveKitJwtEncoder = new NimbusJwtEncoder(
                new ImmutableSecret<>(key)
        );
    }

    public LiveKitTokenResponse createToken(
            String email,
            Long interviewSessionId
    ) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "User not found"
                ));

        InterviewSession interview = interviewSessionRepository
                .findById(interviewSessionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Interview not found"
                ));

        // Verify interview ownership
        if (!Objects.equals(
                interview.getUser().getId(),
                user.getId()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot access this interview"
            );
        }

        // Prevent reconnecting to completed interviews.
        if ("COMPLETED".equalsIgnoreCase(interview.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This interview has already been completed."
            );
        }

        // Fetch the main questions saved in PostgreSQL
        List<InterviewQuestion> savedQuestions =
                questionRepository
                        .findAllBySession_IdOrderByQuestionNumberAsc(
                                interview.getId()
                        );

        if (savedQuestions.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "No interview questions are available for this session."
            );
        }

        List<String> questionTexts = savedQuestions.stream()
                .map(InterviewQuestion::getQuestionText)
                .collect(Collectors.toList());

        if (questionTexts.size() != interview.getQuestionCount()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The saved question count does not match the interview configuration."
            );
        }

        String identity = "user-" + user.getId();
        String roomName = "interview-" + java.util.UUID.randomUUID();

        // Dispatch the agent with saved main questions
        dispatchService.dispatchAgent(
                roomName,
                user.getId(),
                interview.getId(),
                interview.getSubject(),
                interview.getDifficulty(),
                interview.getQuestionCount(),
                interview.getDurationMinutes(),
                questionTexts
        );

        Instant now = Instant.now();

        Map<String, Object> videoGrant = Map.of(
                "roomJoin", true,
                "room", roomName,
                "canPublish", true,
                "canSubscribe", true,
                "canPublishData", true
        );

        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer(apiKey)
                .subject(identity)
                .issuedAt(now)
                .expiresAt(now.plusSeconds(expirationSeconds))
                .claim("video", videoGrant)
                .build();

        JwsHeader header = JwsHeader
                .with(MacAlgorithm.HS256)
                .build();

        String token = liveKitJwtEncoder.encode(
                JwtEncoderParameters.from(header, claims)
        ).getTokenValue();

        // Mark the session as in progress when token creation succeeds.
        interview.setStatus("IN_PROGRESS");
        interviewSessionRepository.save(interview);

        return new LiveKitTokenResponse(
                serverUrl,
                token,
                roomName,
                identity,
                interview.getDurationMinutes()
        );
    }
}
