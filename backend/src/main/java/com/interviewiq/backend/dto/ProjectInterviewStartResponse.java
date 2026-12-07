package com.interviewiq.backend.dto;

public record ProjectInterviewStartResponse(
        Long sessionId,
        String projectName,
        String firstQuestion,
        int currentQuestionNumber,
        int totalQuestions
) {
}