
package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.ActualInterviewQuestionRequest;
import com.interviewiq.backend.service.InterviewQuestionService;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/api/internal/interviews")
public class InternalInterviewController {

    private final InterviewQuestionService questionService;
    private final String internalSecret;

    public InternalInterviewController(
            InterviewQuestionService questionService,
            @Value("${interviewiq.agent.internal-secret}")
            String internalSecret
    ) {
        this.questionService = questionService;
        this.internalSecret = internalSecret;
    }

    @PostMapping("/{sessionId}/questions")
    public ResponseEntity<Void> registerActualQuestion(
            @PathVariable Long sessionId,
            @RequestHeader(
                    value = "X-InterviewIQ-Agent-Secret",
                    required = false
            ) String suppliedSecret,
            @RequestBody ActualInterviewQuestionRequest request
    ) {

        if (!isValidSecret(suppliedSecret)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        if (request.userId() == null
                || request.questionText() == null
                || request.questionText().isBlank()) {
            return ResponseEntity.badRequest().build();
        }

        questionService.registerActualQuestion(
                sessionId,
                request.userId(),
                request.questionNumber(),
                request.questionText()
        );

        return ResponseEntity.ok().build();
    }

    private boolean isValidSecret(String suppliedSecret) {

        if (suppliedSecret == null || suppliedSecret.isBlank()) {
            return false;
        }

        return MessageDigest.isEqual(
                internalSecret.getBytes(StandardCharsets.UTF_8),
                suppliedSecret.getBytes(StandardCharsets.UTF_8)
        );
    }
}
