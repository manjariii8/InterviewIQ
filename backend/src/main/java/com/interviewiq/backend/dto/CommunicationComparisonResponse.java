
package com.interviewiq.backend.dto;

import java.util.List;

public record CommunicationComparisonResponse(
        int clarity,
        int sentenceStructure,
        int organization,
        int completeness,
        int professionalExpression,
        int overallScore,
        String improvementSummary,
        List<String> strengths,
        List<String> remainingImprovements,
        String improvedExample
) {
}
