
package com.interviewiq.backend.dto;

import java.util.List;

public record ExplainTechFinishResponse(
        Integer overallScore,
        Integer clarity,
        Integer sentenceStructure,
        Integer organization,
        Integer professionalExpression,
        String feedback,
        List<String> strengths,
        List<String> improvements,
        String practiceRecommendation
) {
}
