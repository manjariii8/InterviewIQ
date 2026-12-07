package com.interviewiq.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "interview_sessions")
public class InterviewSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String subject;

    @Column(nullable = false)
    private String difficulty;

    @Column(nullable = false)
    private String status;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false, columnDefinition = "integer default 5")
    private int totalQuestions = 5;

    @Column(nullable = false, columnDefinition = "integer default 1")
    private int currentQuestionNumber = 1;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private Integer questionCount = 5;

    @Column(nullable = false)
    private Integer durationMinutes = 30;

    public InterviewSession() {
    }

    public Integer getQuestionCount() {
        return questionCount;
    }

    public void setQuestionCount(Integer questionCount) {
        this.questionCount = questionCount;
    }

    public Integer getDurationMinutes() {
        return durationMinutes;
    }

    public void setDurationMinutes(Integer durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    // Retains compatibility with the earlier service.
    public InterviewSession(String subject, String difficulty) {
        this.subject = subject;
        this.difficulty = difficulty;
        this.status = "CREATED";
    }

    public InterviewSession(
            String subject,
            String difficulty,
            User user,
            int totalQuestions
    ) {
        this.subject = subject;
        this.difficulty = difficulty;
        this.user = user;
        this.totalQuestions = totalQuestions;
        this.currentQuestionNumber = 1;
        this.status = "IN_PROGRESS";
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();

        if (this.status == null) {
            this.status = "CREATED";
        }
    }

    public Long getId() {
        return id;
    }

    public String getSubject() {
        return subject;
    }

    public String getDifficulty() {
        return difficulty;
    }

    public String getStatus() {
        return status;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public int getTotalQuestions() {
        return totalQuestions;
    }

    public int getCurrentQuestionNumber() {
        return currentQuestionNumber;
    }

    public User getUser() {
        return user;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public void setCurrentQuestionNumber(int number) {
        this.currentQuestionNumber = number;
    }
}