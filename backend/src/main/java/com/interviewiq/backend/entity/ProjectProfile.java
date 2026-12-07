package com.interviewiq.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "project_profiles")
public class ProjectProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 200)
    private String projectName;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String technologies;

    private String sourceResumeName;

    private LocalDateTime createdAt;

    public ProjectProfile() {
    }

    public ProjectProfile(
            User user,
            String projectName,
            String description,
            String technologies,
            String sourceResumeName
    ) {
        this.user = user;
        this.projectName = projectName;
        this.description = description;
        this.technologies = technologies;
        this.sourceResumeName = sourceResumeName;
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getProjectName() {
        return projectName;
    }

    public String getDescription() {
        return description;
    }

    public String getTechnologies() {
        return technologies;
    }

    public String getSourceResumeName() {
        return sourceResumeName;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}