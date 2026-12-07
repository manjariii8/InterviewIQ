
package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.InterviewReportResponse;
import com.interviewiq.backend.dto.ReportAnalyticsResponse;
import com.interviewiq.backend.service.InterviewReportService;
import com.interviewiq.backend.service.ReportAnalyticsService;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports")
public class InterviewReportController {

    private final InterviewReportService reportService;
    private final ReportAnalyticsService analyticsService;

    public InterviewReportController(
            InterviewReportService reportService,
            ReportAnalyticsService analyticsService
    ) {
        this.reportService = reportService;
        this.analyticsService = analyticsService;
    }

    @GetMapping("/analytics")
    public ReportAnalyticsResponse getAnalytics(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return analyticsService.getAnalytics(jwt.getSubject());
    }

    @GetMapping("/{sessionId}")
    public InterviewReportResponse getReport(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return reportService.getReport(
                sessionId,
                jwt.getSubject()
        );
    }
}
