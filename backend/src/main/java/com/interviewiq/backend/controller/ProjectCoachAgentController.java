
package com.interviewiq.backend.controller;

import com.interviewiq.backend.entity.ProjectInterviewSession;
import com.interviewiq.backend.repository.ProjectInterviewSessionRepository;
import com.interviewiq.backend.service.ProjectInterviewService;
import com.interviewiq.backend.dto.ProjectInterviewTurnRequest;
import com.interviewiq.backend.dto.ProjectInterviewTurnResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/api/internal/project-coach/interviews")
public class ProjectCoachAgentController {

    private final ProjectInterviewSessionRepository sessionRepository;
    private final ProjectInterviewService interviewService;
    private final String internalSecret;

    public ProjectCoachAgentController(
            ProjectInterviewSessionRepository sessionRepository,
            ProjectInterviewService interviewService,
            @Value("${interviewiq.agent.internal-secret}") String internalSecret
    ) {
        this.sessionRepository = sessionRepository;
        this.interviewService = interviewService;
        this.internalSecret = internalSecret;
    }

    @PostMapping("/{sessionId}/turn")
    public ProjectInterviewTurnResponse processVoiceTurn(
            @PathVariable Long sessionId,
            @RequestHeader("X-InterviewIQ-Agent-Secret") String providedSecret,
            @RequestBody AgentTurnRequest request
    ) {
        if (!isValidSecret(providedSecret)) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid agent credentials."
            );
        }

        if (request.userId() == null ||
                request.answerText() == null ||
                request.answerText().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "User ID and answer transcript are required."
            );
        }

        ProjectInterviewSession session =
                sessionRepository.findByIdAndUser_Id(
                        sessionId,
                        request.userId()
                ).orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Project interview session not found."
                        )
                );

        // Reuse the existing authenticated service workflow.
        return interviewService.processTurn(
                sessionId,
                new ProjectInterviewTurnRequest(request.answerText()),
                session.getUser().getEmail()
        );
    }

    private boolean isValidSecret(String providedSecret) {
        if (providedSecret == null) {
            return false;
        }

        return MessageDigest.isEqual(
                internalSecret.getBytes(StandardCharsets.UTF_8),
                providedSecret.getBytes(StandardCharsets.UTF_8)
        );
    }

    public record AgentTurnRequest(
            Long userId,
            String answerText
    ) {}
}
