
package com.interviewiq.backend.dto;

public record ExplainTechTurnResponse(
        String assistantMessage,
        String responseType,
        String coachingTip,
        boolean shouldRetry
) {
}
