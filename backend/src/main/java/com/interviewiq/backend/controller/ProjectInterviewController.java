package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.*;
import com.interviewiq.backend.service.ProjectInterviewService;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/project-coach/interview")
public class ProjectInterviewController {

    private final ProjectInterviewService interviewService;

    public ProjectInterviewController(
            ProjectInterviewService interviewService
    ) {
        this.interviewService = interviewService;
    }

    @PostMapping("/start")
    public ProjectInterviewStartResponse startInterview(
            @RequestBody ProjectInterviewStartRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return interviewService.startInterview(
                request,
                jwt.getSubject()
        );
    }

    @PostMapping("/{sessionId}/turn")
    public ProjectInterviewTurnResponse processTurn(
            @PathVariable Long sessionId,
            @RequestBody ProjectInterviewTurnRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return interviewService.processTurn(
                sessionId,
                request,
                jwt.getSubject()
        );
    }

    @PostMapping("/{sessionId}/finish")
    public ProjectInterviewReportResponse finishInterview(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return interviewService.finishInterview(
                sessionId,
                jwt.getSubject()
        );
    }

    @GetMapping("/history")
    public List<ProjectInterviewHistoryResponse> getHistory(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return interviewService.getHistory(jwt.getSubject());
    }

    @GetMapping("/{sessionId}/report")
    public ProjectInterviewReportResponse getReport(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return interviewService.getReport(
                sessionId,
                jwt.getSubject()
        );
    }
}