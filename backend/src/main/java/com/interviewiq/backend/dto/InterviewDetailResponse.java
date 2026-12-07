
package com.interviewiq.backend.dto;

import com.interviewiq.backend.entity.InterviewSession;
import java.time.LocalDateTime;
import java.util.List;

public record InterviewDetailResponse(
        Long id,
        String subject,
        String difficulty,
        String status,
        int totalQuestions,
        int currentQuestionNumber,
        LocalDateTime createdAt,
        List<InterviewQuestionResponse> questions,
        Integer questionCount,
        Integer durationMinutes
) {

    public static InterviewDetailResponse from(
            InterviewSession session,
            List<InterviewQuestionResponse> questions
    ) {
        return new InterviewDetailResponse(
                session.getId(),
                session.getSubject(),
                session.getDifficulty(),
                session.getStatus(),
                session.getTotalQuestions(),
                session.getCurrentQuestionNumber(),
                session.getCreatedAt(),
                questions,
                session.getQuestionCount(),
                session.getDurationMinutes()
        );
    }
}
