
package com.interviewiq.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ReportAnalyticsResponse(

        int totalInterviews,
        int completedInterviews,
        int totalExplainTechSessions,

        double averageTechnicalScore,
        double averageCommunicationScore,

        TechnicalBreakdown technicalBreakdown,
        CommunicationBreakdown communicationBreakdown,

        List<SubjectPerformance> subjectPerformance,
        List<ProgressPoint> technicalProgress,
        List<ProgressPoint> communicationProgress

) {

    public record TechnicalBreakdown(
            double technicalAccuracy,
            double completeness,
            double reasoning,
            double practicalApplication
    ) {}

    public record CommunicationBreakdown(
            double clarity,
            double sentenceStructure,
            double organization,
            double professionalExpression
    ) {}

    public record SubjectPerformance(
            String subject,
            double averageScore,
            int answeredQuestions
    ) {}

    public record ProgressPoint(
            LocalDateTime date,
            double score
    ) {}
}
