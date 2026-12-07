
package com.interviewiq.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "project_interview_sessions")
public class ProjectInterviewSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "project_id", nullable = false)
    private ProjectProfile project;

    private String difficulty;

    private String status = "ACTIVE";

    @Column(columnDefinition = "TEXT")
    private String conversation;

    @Column(length = 1000)
    private String currentQuestion;

    private int currentQuestionNumber = 1;

    private int totalQuestions = 8;

    private Integer overallScore;
    private Integer technicalUnderstanding;
    private Integer architectureKnowledge;
    private Integer technologyDecisions;
    private Integer problemSolving;
    private Integer communication;

    @Column(columnDefinition = "TEXT")
    private String feedback;

    @Column(columnDefinition = "TEXT")
    private String strengths;

    @Column(columnDefinition = "TEXT")
    private String improvements;

    private LocalDateTime createdAt;
    private LocalDateTime completedAt;

    public ProjectInterviewSession() {
    }

    public ProjectInterviewSession(
            User user,
            ProjectProfile project,
            String difficulty,
            String firstQuestion
    ) {
        this(
                user,
                project,
                difficulty,
                firstQuestion,
                8
        );
    }

    public ProjectInterviewSession(
            User user,
            ProjectProfile project,
            String difficulty,
            String firstQuestion,
            int totalQuestions
    ) {
        this.user = user;
        this.project = project;
        this.difficulty = difficulty;
        this.currentQuestion = firstQuestion;
        this.currentQuestionNumber = 1;
        this.totalQuestions = totalQuestions;
        this.status = "ACTIVE";
        this.conversation = "";
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public ProjectProfile getProject() {
        return project;
    }

    public String getDifficulty() {
        return difficulty;
    }

    public String getStatus() {
        return status;
    }

    public String getConversation() {
        return conversation;
    }

    public String getCurrentQuestion() {
        return currentQuestion;
    }

    public int getCurrentQuestionNumber() {
        return currentQuestionNumber;
    }

    public int getTotalQuestions() {
        return totalQuestions;
    }

    public Integer getOverallScore() {
        return overallScore;
    }

    public Integer getTechnicalUnderstanding() {
        return technicalUnderstanding;
    }

    public Integer getArchitectureKnowledge() {
        return architectureKnowledge;
    }

    public Integer getTechnologyDecisions() {
        return technologyDecisions;
    }

    public Integer getProblemSolving() {
        return problemSolving;
    }

    public Integer getCommunication() {
        return communication;
    }

    public String getFeedback() {
        return feedback;
    }

    public String getStrengths() {
        return strengths;
    }

    public String getImprovements() {
        return improvements;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getCompletedAt() {
        return completedAt;
    }

    public void setConversation(String conversation) {
        this.conversation = conversation;
    }

    public void setCurrentQuestion(String currentQuestion) {
        this.currentQuestion = currentQuestion;
    }

    public void setCurrentQuestionNumber(int currentQuestionNumber) {
        this.currentQuestionNumber = currentQuestionNumber;
    }

    public void complete(
            int overallScore,
            int technicalUnderstanding,
            int architectureKnowledge,
            int technologyDecisions,
            int problemSolving,
            int communication,
            String feedback,
            String strengths,
            String improvements
    ) {
        this.overallScore = overallScore;
        this.technicalUnderstanding = technicalUnderstanding;
        this.architectureKnowledge = architectureKnowledge;
        this.technologyDecisions = technologyDecisions;
        this.problemSolving = problemSolving;
        this.communication = communication;
        this.feedback = feedback;
        this.strengths = strengths;
        this.improvements = improvements;
        this.status = "COMPLETED";
        this.completedAt = LocalDateTime.now();
    }
}
