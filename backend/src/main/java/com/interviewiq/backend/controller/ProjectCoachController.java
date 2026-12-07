package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.ProjectProfileResponse;
import com.interviewiq.backend.service.ProjectCoachService;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/project-coach")
public class ProjectCoachController {

    private final ProjectCoachService projectCoachService;

    public ProjectCoachController(
            ProjectCoachService projectCoachService
    ) {
        this.projectCoachService = projectCoachService;
    }

    @PostMapping(
            value = "/resume",
            consumes = "multipart/form-data"
    )
    public List<ProjectProfileResponse> uploadResume(
            @RequestParam("file") MultipartFile file,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return projectCoachService.uploadResume(
                file,
                jwt.getSubject()
        );
    }

    @GetMapping("/projects")
    public List<ProjectProfileResponse> getProjects(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return projectCoachService.getProjects(jwt.getSubject());
    }

    @DeleteMapping("/projects/{projectId}")
    public Map<String, String> deleteProject(
            @PathVariable Long projectId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        projectCoachService.deleteProject(
                projectId,
                jwt.getSubject()
        );

        return Map.of("message", "Project deleted successfully");
    }
}