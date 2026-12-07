package com.interviewiq.backend.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ProjectProfileResponse(
        Long id,
        String projectName,
        String description,
        List<String> technologies,
        String sourceResumeName,
        LocalDateTime createdAt
) {
}