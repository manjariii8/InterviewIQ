
package com.interviewiq.backend.dto;

import java.time.LocalDateTime;

public record ExplainTechHistoryResponse(
        Long id,
        String topic,
        Integer communicationScore,
        String status,
        LocalDateTime createdAt,
        LocalDateTime completedAt
) {
}
