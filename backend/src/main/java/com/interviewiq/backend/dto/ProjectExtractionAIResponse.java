package com.interviewiq.backend.dto;

import java.util.List;

public record ProjectExtractionAIResponse(
        List<ExtractedProject> projects
) {
    public record ExtractedProject(
            String projectName,
            String description,
            List<String> technologies
    ) {
    }
}