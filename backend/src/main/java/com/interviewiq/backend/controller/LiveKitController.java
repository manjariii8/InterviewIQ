
package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.LiveKitTokenResponse;
import com.interviewiq.backend.service.LiveKitTokenService;
import com.interviewiq.backend.repository.InterviewSessionRepository;
import com.interviewiq.backend.entity.InterviewSession;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/livekit")
public class LiveKitController {

    private final LiveKitTokenService liveKitTokenService;
    private final InterviewSessionRepository interviewSessionRepository;

    public LiveKitController(
            LiveKitTokenService liveKitTokenService,
            InterviewSessionRepository interviewSessionRepository
    ) {
        this.liveKitTokenService = liveKitTokenService;
        this.interviewSessionRepository = interviewSessionRepository;
    }

    @PostMapping("/token")
    public LiveKitTokenResponse createToken(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam Long interviewSessionId
    ) {
        return liveKitTokenService.createToken(
                jwt.getSubject(),
                interviewSessionId
        );
    }

    @PatchMapping("/sessions/{id}/complete")
    public String completeInterview(
            @PathVariable Long id,
            @AuthenticationPrincipal Jwt jwt
    ) {

        InterviewSession interview = interviewSessionRepository
                .findByIdAndUser_Email(id, jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Interview not found"
                ));

        interview.setStatus("COMPLETED");
        interviewSessionRepository.save(interview);

        return "Interview completed successfully.";
    }
}
