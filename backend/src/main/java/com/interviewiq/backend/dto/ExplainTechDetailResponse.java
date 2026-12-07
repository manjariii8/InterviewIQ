
package com.interviewiq.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ExplainTechDetailResponse(
        Long id,
        String topic,
        String conversation,
        Integer overallScore,
        Integer clarity,
        Integer sentenceStructure,
        Integer organization,
        Integer professionalExpression,
        String feedback,
        List<String> strengths,
        List<String> improvements,
        String practiceRecommendation,
        String status,
        LocalDateTime createdAt,
        LocalDateTime completedAt
) {}
