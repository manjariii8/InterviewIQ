
package com.interviewiq.backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "explain_tech_sessions")
public class ExplainTechSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private String topic;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String conversation;

    private Integer communicationScore;

    @Column(columnDefinition = "TEXT")
    private String feedback;

    @Column(columnDefinition = "TEXT")
    private String strengths;

    @Column(columnDefinition = "TEXT")
    private String improvements;

    @Column(nullable = false)
    private String status = "ACTIVE";

    private LocalDateTime createdAt;

    private LocalDateTime completedAt;

    @Column
    private Integer clarity;

    @Column
    private Integer sentenceStructure;

    @Column
    private Integer organization;

    @Column
    private Integer professionalExpression;

    @Column(columnDefinition = "TEXT")
    private String practiceRecommendation;

    public ExplainTechSession() {
    }

    public ExplainTechSession(User user, String topic, String conversation) {
        this.user = user;
        this.topic = topic;
        this.conversation = conversation;
        this.status = "ACTIVE";
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public User getUser() {
        return user;
    }

    public String getTopic() {
        return topic;
    }

    public String getConversation() {
        return conversation;
    }

    public Integer getCommunicationScore() {
        return communicationScore;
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

    public String getStatus() {
        return status;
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

    public void setCommunicationScore(Integer communicationScore) {
        this.communicationScore = communicationScore;
    }

    public void setFeedback(String feedback) {
        this.feedback = feedback;
    }

    public void setStrengths(String strengths) {
        this.strengths = strengths;
    }

    public void setImprovements(String improvements) {
        this.improvements = improvements;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public void setCompletedAt(LocalDateTime completedAt) {
        this.completedAt = completedAt;
    }
    public Integer getClarity() {
        return clarity;
    }

    public void setClarity(Integer clarity) {
        this.clarity = clarity;
    }

    public Integer getSentenceStructure() {
        return sentenceStructure;
    }

    public void setSentenceStructure(Integer sentenceStructure) {
        this.sentenceStructure = sentenceStructure;
    }

    public Integer getOrganization() {
        return organization;
    }

    public void setOrganization(Integer organization) {
        this.organization = organization;
    }

    public Integer getProfessionalExpression() {
        return professionalExpression;
    }

    public void setProfessionalExpression(Integer professionalExpression) {
        this.professionalExpression = professionalExpression;
    }

    public String getPracticeRecommendation() {
        return practiceRecommendation;
    }

    public void setPracticeRecommendation(String practiceRecommendation) {
        this.practiceRecommendation = practiceRecommendation;
    }
}
