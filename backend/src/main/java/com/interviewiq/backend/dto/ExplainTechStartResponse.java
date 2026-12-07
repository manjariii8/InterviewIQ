
package com.interviewiq.backend.dto;

public record ExplainTechStartResponse(
        Long sessionId,
        String topic,
        String assistantMessage
) {
}
