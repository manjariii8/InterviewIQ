package com.interviewiq.backend.dto;

import java.util.List;

public record InterviewReportResponse(
        Long sessionId,
        String subject,
        String difficulty,
        String status,
        int totalQuestions,
        int answeredQuestions,
        double overallScore,
        double technicalAccuracy,
        double completeness,
        double reasoning,
        double practicalApplication,
        List<QuestionReport> questions
) {
    public record QuestionReport(
            Long questionId,
            int questionNumber,
            String questionText,
            String answerText,
            Double score,
            Double technicalAccuracy,
            Double completeness,
            Double reasoning,
            Double practicalApplication,
            String feedback,
            String strengths,
            String improvements,
            String referenceAnswer
    ) {}
}