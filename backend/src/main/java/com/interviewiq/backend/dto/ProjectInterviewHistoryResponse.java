package com.interviewiq.backend.dto;

import java.time.LocalDateTime;

public record ProjectInterviewHistoryResponse(
        Long sessionId,
        String projectName,
        String difficulty,
        String status,
        Integer overallScore,
        LocalDateTime createdAt,
        LocalDateTime completedAt
) {
}