
package com.interviewiq.backend.dto;

public record ProjectInterviewQuestionDetail(
        int questionNumber,
        String question,
        String answer,
        Integer score,
        String feedback
) {
}
