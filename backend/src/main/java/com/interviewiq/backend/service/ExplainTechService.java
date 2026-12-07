
package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.*;
import com.interviewiq.backend.entity.ExplainTechSession;
import com.interviewiq.backend.entity.User;
import com.interviewiq.backend.repository.ExplainTechSessionRepository;
import com.interviewiq.backend.repository.UserRepository;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;

import java.util.Arrays;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class ExplainTechService {

    private final RestClient restClient;
    private final String evaluatorSecret;

    private final UserRepository userRepository;
    private final ExplainTechSessionRepository sessionRepository;

    public ExplainTechService(
            @Value("${evaluator.url}") String evaluatorUrl,
            @Value("${evaluator.secret}") String evaluatorSecret,
            UserRepository userRepository,
            ExplainTechSessionRepository sessionRepository
    ) {
        this.restClient = RestClient.builder()
                .baseUrl(evaluatorUrl)
                .build();

        this.evaluatorSecret = evaluatorSecret;
        this.userRepository = userRepository;
        this.sessionRepository = sessionRepository;
    }

    // -----------------------------------------
    // START A NEW PRACTICE SESSION
    // -----------------------------------------

    public ExplainTechStartResponse startSession(String email) {

        User user = getUser(email);

        ExplainTechStartResponse aiResponse = restClient.post()
                .uri("/explain-tech/start")
                .header("x-evaluator-secret", evaluatorSecret)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of())
                .retrieve()
                .body(ExplainTechStartResponse.class);

        if (aiResponse == null ||
                aiResponse.topic() == null ||
                aiResponse.assistantMessage() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to start ExplainTech session"
            );
        }

        String conversation =
                "AI: " + aiResponse.assistantMessage() + "\n";

        ExplainTechSession session = new ExplainTechSession(
                user,
                aiResponse.topic(),
                conversation
        );

        sessionRepository.save(session);

        return new ExplainTechStartResponse(
                session.getId(),
                session.getTopic(),
                aiResponse.assistantMessage()
        );
    }

    // -----------------------------------------
    // PROCESS ONE STUDENT ANSWER
    // -----------------------------------------

    public ExplainTechTurnResponse processTurn(
            Long sessionId,
            ExplainTechTurnRequest request,
            String email
    ) {

        User user = getUser(email);

        ExplainTechSession session = getSession(sessionId, user.getId());

        if (!"ACTIVE".equals(session.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This practice session is already completed"
            );
        }

        if (request.answerText() == null ||
                request.answerText().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Your spoken answer cannot be empty"
            );
        }

        String previousConversation = session.getConversation();

        ExplainTechTurnResponse aiResponse =
                restClient.post()
                        .uri("/explain-tech/turn")
                        .header("x-evaluator-secret", evaluatorSecret)
                        .body(new ExplainTechEvaluatorTurnRequest(
                                session.getTopic(),
                                previousConversation,
                                request.answerText().trim()
                        ))
                        .retrieve()
                        .body(ExplainTechTurnResponse.class);

        if (aiResponse == null ||
                aiResponse.assistantMessage() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to process your answer"
            );
        }

        String updatedConversation =
                previousConversation
                        + "STUDENT: " + request.answerText().trim() + "\n"
                        + "AI: " + aiResponse.assistantMessage() + "\n";

        session.setConversation(updatedConversation);

        sessionRepository.save(session);

        return aiResponse;
    }

    // -----------------------------------------
    // FINISH SESSION AND GENERATE REPORT
    // -----------------------------------------

    public ExplainTechFinishResponse finishSession(
            Long sessionId,
            String email
    ) {

        User user = getUser(email);

        ExplainTechSession session = getSession(sessionId, user.getId());

        if ("COMPLETED".equals(session.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This practice session is already completed"
            );
        }

        ExplainTechFinishResponse report =
                restClient.post()
                        .uri("/explain-tech/finish")
                        .header("x-evaluator-secret", evaluatorSecret)
                        .body(new ExplainTechEvaluatorFinishRequest(
                                session.getTopic(),
                                session.getConversation()
                        ))
                        .retrieve()
                        .body(ExplainTechFinishResponse.class);

        if (report == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to generate your practice report"
            );
        }

        session.setCommunicationScore(report.overallScore());

        session.setClarity(report.clarity());
        session.setSentenceStructure(report.sentenceStructure());
        session.setOrganization(report.organization());
        session.setProfessionalExpression(report.professionalExpression());

        session.setFeedback(report.feedback());

        session.setStrengths(
                report.strengths() == null
                        ? ""
                        : String.join("\n", report.strengths())
        );

        session.setImprovements(
                report.improvements() == null
                        ? ""
                        : String.join("\n", report.improvements())
        );

        session.setPracticeRecommendation(
                report.practiceRecommendation()
        );

        session.setStatus("COMPLETED");
        session.setCompletedAt(LocalDateTime.now());

        sessionRepository.save(session);

        return report;
    }

    // -----------------------------------------
    // GET USER'S PRACTICE HISTORY
    // -----------------------------------------

    public List<ExplainTechHistoryResponse> getHistory(String email) {

        User user = getUser(email);

        return sessionRepository
                .findByUser_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(session -> new ExplainTechHistoryResponse(
                        session.getId(),
                        session.getTopic(),
                        session.getCommunicationScore(),
                        session.getStatus(),
                        session.getCreatedAt(),
                        session.getCompletedAt()
                ))
                .toList();
    }

    // -----------------------------------------
    // HELPER METHODS
    // -----------------------------------------

    private User getUser(String email) {

        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private ExplainTechSession getSession(
            Long sessionId,
            Long userId
    ) {

        return sessionRepository
                .findByIdAndUser_Id(sessionId, userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "ExplainTech session not found"
                ));
    }

    // Internal evaluator request objects

    private record ExplainTechEvaluatorTurnRequest(
            String topic,
            String conversation,
            String answerText
    ) {
    }

    private record ExplainTechEvaluatorFinishRequest(
            String topic,
            String conversation
    ) {
    }
    public ExplainTechDetailResponse getSessionDetails(
            Long sessionId,
            String email
    ) {
        User user = getUser(email);

        ExplainTechSession session = getSession(
                sessionId,
                user.getId()
        );

        return new ExplainTechDetailResponse(
                session.getId(),
                session.getTopic(),
                session.getConversation(),
                session.getCommunicationScore(),
                session.getClarity(),
                session.getSentenceStructure(),
                session.getOrganization(),
                session.getProfessionalExpression(),
                session.getFeedback(),
                parseStoredList(session.getStrengths()),
                parseStoredList(session.getImprovements()),
                session.getPracticeRecommendation(),
                session.getStatus(),
                session.getCreatedAt(),
                session.getCompletedAt()
        );
    }

    private List<String> parseStoredList(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }

        return Arrays.stream(value.split("\\R"))
                .map(String::trim)
                .filter(item -> !item.isBlank())
                .collect(Collectors.toList());
    }
}
