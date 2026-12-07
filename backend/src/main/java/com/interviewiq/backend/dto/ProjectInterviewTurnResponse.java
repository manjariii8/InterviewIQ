package com.interviewiq.backend.dto;

public record ProjectInterviewTurnResponse(
        String evaluatedQuestion,
        String answerText,
        int score,
        String feedback,
        String nextQuestion,
        int currentQuestionNumber,
        int totalQuestions,
        boolean interviewComplete
) {
}