
package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.LiveKitTokenResponse;
import com.interviewiq.backend.service.ProjectCoachLiveKitService;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/project-coach/interview")
public class ProjectCoachLiveKitController {

    private final ProjectCoachLiveKitService liveKitService;

    public ProjectCoachLiveKitController(
            ProjectCoachLiveKitService liveKitService
    ) {
        this.liveKitService = liveKitService;
    }

    @PostMapping("/{sessionId}/livekit-token")
    public LiveKitTokenResponse createToken(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return liveKitService.createToken(
                jwt.getSubject(),
                sessionId
        );
    }
}
