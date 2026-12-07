package com.interviewiq.backend.dto;

public record SubmitAnswerResponse(
        Long sessionId,
        String status,
        InterviewQuestionResponse evaluatedQuestion,
        InterviewQuestionResponse nextQuestion
) {}