
package com.interviewiq.backend.dto;

public record ProjectInterviewStartRequest(
        Long projectId,
        String difficulty,
        Integer totalQuestions
) {}
