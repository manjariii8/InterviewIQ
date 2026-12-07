
package com.interviewiq.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SubmitAnswerRequest(

        @NotBlank(message = "Answer cannot be empty")
        @Size(max = 10000, message = "Answer is too long")
        String answerText

) {}
