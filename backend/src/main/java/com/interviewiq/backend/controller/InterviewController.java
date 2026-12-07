
package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.InterviewDetailResponse;
import com.interviewiq.backend.dto.StartInterviewRequest;
import com.interviewiq.backend.service.InterviewSessionService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/interviews")
public class InterviewController {

    private final InterviewSessionService sessionService;

    public InterviewController(
            InterviewSessionService sessionService
    ) {
        this.sessionService = sessionService;
    }

    // Retrieve interview history
    @GetMapping
    public List<InterviewDetailResponse> getAllInterviews(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return sessionService.getAllSessions(jwt.getSubject());
    }

    // Create a new interview session
    @PostMapping("/start")
    @ResponseStatus(HttpStatus.CREATED)
    public InterviewDetailResponse startInterview(
            @Valid @RequestBody StartInterviewRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return sessionService.createSession(
                request,
                jwt.getSubject()
        );
    }

    // Retrieve a particular interview session
    @GetMapping("/{id}")
    public InterviewDetailResponse getInterview(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return sessionService.getSession(
                id,
                jwt.getSubject()
        );
    }
}
