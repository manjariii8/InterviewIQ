package com.interviewiq.backend.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(
        name = "interview_questions",
        uniqueConstraints = {
                @UniqueConstraint(
                        columnNames = {"session_id", "question_number"}
                )
        }
)
public class InterviewQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private int questionNumber;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String questionText;

    @Column(columnDefinition = "TEXT")
    private String answerText;

    private Double score;

    @Column(columnDefinition = "TEXT")
    private String feedback;

    @Column(columnDefinition = "TEXT")
    private String strengths;

    @Column(columnDefinition = "TEXT")
    private String improvements;

    @Column(columnDefinition = "TEXT")
    private String referenceAnswer;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private InterviewSession session;

    private Double technicalAccuracy;

    private Double completeness;

    private Double reasoning;

    private Double practicalApplication;

    @Column(columnDefinition = "TEXT")
    private String evidence;

    @Column(nullable = false)
    private boolean actuallyAsked = false;

    protected InterviewQuestion() {
        // Required by Hibernate
    }

    public InterviewQuestion(
            InterviewSession session,
            int questionNumber,
            String questionText
    ) {
        this.session = session;
        this.questionNumber = questionNumber;
        this.questionText = questionText;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public int getQuestionNumber() {
        return questionNumber;
    }

    public String getQuestionText() {
        return questionText;
    }

    public String getAnswerText() {
        return answerText;
    }

    public Double getScore() {
        return score;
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

    public String getReferenceAnswer() {
        return referenceAnswer;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public InterviewSession getSession() {
        return session;
    }
    public Double getTechnicalAccuracy() {
        return technicalAccuracy;
    }

    public Double getCompleteness() {
        return completeness;
    }

    public Double getReasoning() {
        return reasoning;
    }

    public Double getPracticalApplication() {
        return practicalApplication;
    }

    public String getEvidence() {
        return evidence;
    }
    public boolean isActuallyAsked() {
        return actuallyAsked;
    }

    public void setEvaluation(
            String answer,
            Double score,
            Double technicalAccuracy,
            Double completeness,
            Double reasoning,
            Double practicalApplication,
            String evidence,
            String feedback,
            String strengths,
            String improvements,
            String referenceAnswer
    ) {
        this.answerText = answer;
        this.score = score;
        this.technicalAccuracy = technicalAccuracy;
        this.completeness = completeness;
        this.reasoning = reasoning;
        this.practicalApplication = practicalApplication;
        this.evidence = evidence;
        this.feedback = feedback;
        this.strengths = strengths;
        this.improvements = improvements;
        this.referenceAnswer = referenceAnswer;
    }

    public void updateActualQuestion(String actualQuestion) {
        if (actualQuestion == null || actualQuestion.isBlank()) {
            throw new IllegalArgumentException("Question cannot be empty.");
        }

        this.questionText = actualQuestion.trim();

        // Reset evaluation if the question text is changed.
        this.answerText = null;
        this.score = null;
        this.technicalAccuracy = null;
        this.completeness = null;
        this.reasoning = null;
        this.practicalApplication = null;
        this.evidence = null;
        this.feedback = null;
        this.strengths = null;
        this.improvements = null;
        this.referenceAnswer = null;
        this.actuallyAsked = true;
    }


}
