
package com.interviewiq.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record AiEvaluation(

        @NotNull
        @Min(0)
        @Max(100)
        Double score,

        @NotNull
        @Min(0)
        @Max(100)
        Double technicalAccuracy,

        @NotNull
        @Min(0)
        @Max(100)
        Double completeness,

        @NotNull
        @Min(0)
        @Max(100)
        Double reasoning,

        @NotNull
        @Min(0)
        @Max(100)
        Double practicalApplication,

        String evidence,
        String feedback,
        List<String> strengths,
        List<String> improvements,
        String referenceAnswer
) {}