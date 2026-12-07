package com.interviewiq.backend.dto;

public record LiveKitTokenResponse(
        String serverUrl,
        String token,
        String roomName,
        String identity,
        Integer durationMinutes
) {}