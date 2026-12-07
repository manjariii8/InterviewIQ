
package com.interviewiq.backend.dto;

public record ActualInterviewQuestionRequest(
        Long userId,
        int questionNumber,
        String questionText
) {}
