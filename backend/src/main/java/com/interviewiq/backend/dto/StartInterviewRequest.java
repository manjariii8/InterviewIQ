
package com.interviewiq.backend.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record StartInterviewRequest(

        @NotBlank
        @Size(max = 100)
        String subject,

        @NotBlank
        @Size(max = 30)
        String difficulty,

        @NotNull
        @Min(5)
        @Max(15)
        Integer questionCount,

        @NotNull
        @Min(15)
        @Max(60)
        Integer durationMinutes

) {}
