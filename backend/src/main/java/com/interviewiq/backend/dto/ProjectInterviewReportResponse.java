
package com.interviewiq.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ProjectInterviewReportResponse(
        Long sessionId,
        String projectName,
        String difficulty,
        String status,
        int overallScore,
        int technicalUnderstanding,
        int architectureKnowledge,
        int technologyDecisions,
        int problemSolving,
        int communication,
        String feedback,
        List<String> strengths,
        List<String> improvements,
        List<ProjectInterviewQuestionDetail> questionDetails,
        LocalDateTime createdAt,
        LocalDateTime completedAt
) {
}
