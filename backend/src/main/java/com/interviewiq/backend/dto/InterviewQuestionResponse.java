
package com.interviewiq.backend.dto;

import com.interviewiq.backend.entity.InterviewQuestion;

import java.time.LocalDateTime;

public record InterviewQuestionResponse(

        Long id,
        int questionNumber,
        String questionText,
        String answerText,

        Double score,
        Double technicalAccuracy,
        Double completeness,
        Double reasoning,
        Double practicalApplication,

        String evidence,
        String feedback,
        String strengths,
        String improvements,
        String referenceAnswer,

        LocalDateTime createdAt

) {

    public static InterviewQuestionResponse from(
            InterviewQuestion question
    ) {

        return new InterviewQuestionResponse(
                question.getId(),
                question.getQuestionNumber(),
                question.getQuestionText(),
                question.getAnswerText(),

                question.getScore(),
                question.getTechnicalAccuracy(),
                question.getCompleteness(),
                question.getReasoning(),
                question.getPracticalApplication(),

                question.getEvidence(),
                question.getFeedback(),
                question.getStrengths(),
                question.getImprovements(),
                question.getReferenceAnswer(),

                question.getCreatedAt()
        );
    }
}
