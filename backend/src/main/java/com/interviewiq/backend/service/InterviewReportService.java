
package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.InterviewReportResponse;
import com.interviewiq.backend.entity.InterviewQuestion;
import com.interviewiq.backend.entity.InterviewSession;
import com.interviewiq.backend.repository.InterviewQuestionRepository;
import com.interviewiq.backend.repository.InterviewSessionRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@Service
public class InterviewReportService {

    private final InterviewSessionRepository sessionRepository;
    private final InterviewQuestionRepository questionRepository;

    public InterviewReportService(
            InterviewSessionRepository sessionRepository,
            InterviewQuestionRepository questionRepository
    ) {
        this.sessionRepository = sessionRepository;
        this.questionRepository = questionRepository;
    }

    public InterviewReportResponse getReport(Long sessionId, String email) {

        InterviewSession session = sessionRepository
                .findByIdAndUser_Email(sessionId, email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Interview session not found."
                ));

        List<InterviewQuestion> questions = questionRepository
                .findAllBySession_IdAndActuallyAskedTrueOrderByQuestionNumberAsc(
                        sessionId
                );

        List<InterviewQuestion> answered = questions.stream()
                .filter(q -> q.getAnswerText() != null
                        && !q.getAnswerText().isBlank())
                .toList();

        double overallScore = average(
                answered.stream()
                        .map(InterviewQuestion::getScore)
                        .toList()
        );

        double technicalAccuracy = average(
                answered.stream()
                        .map(InterviewQuestion::getTechnicalAccuracy)
                        .toList()
        );

        double completeness = average(
                answered.stream()
                        .map(InterviewQuestion::getCompleteness)
                        .toList()
        );

        double reasoning = average(
                answered.stream()
                        .map(InterviewQuestion::getReasoning)
                        .toList()
        );

        double practicalApplication = average(
                answered.stream()
                        .map(InterviewQuestion::getPracticalApplication)
                        .toList()
        );

        List<InterviewReportResponse.QuestionReport> questionReports =
                questions.stream()
                        .map(q -> new InterviewReportResponse.QuestionReport(
                                q.getId(),
                                q.getQuestionNumber(),
                                q.getQuestionText(),
                                q.getAnswerText(),
                                q.getScore(),
                                q.getTechnicalAccuracy(),
                                q.getCompleteness(),
                                q.getReasoning(),
                                q.getPracticalApplication(),
                                q.getFeedback(),
                                q.getStrengths(),
                                q.getImprovements(),
                                q.getReferenceAnswer()
                        ))
                        .toList();

        // Configured question count, not the number actually registered.
        int configuredQuestionCount = session.getQuestionCount() != null
                ? session.getQuestionCount()
                : session.getTotalQuestions();

        return new InterviewReportResponse(
                session.getId(),
                session.getSubject(),
                session.getDifficulty(),
                session.getStatus(),
                configuredQuestionCount,
                answered.size(),
                overallScore,
                technicalAccuracy,
                completeness,
                reasoning,
                practicalApplication,
                questionReports
        );
    }

    private double average(List<Double> values) {
        List<Double> validValues = values.stream()
                .filter(Objects::nonNull)
                .toList();

        if (validValues.isEmpty()) {
            return 0;
        }

        return Math.round(
                validValues.stream()
                        .mapToDouble(Double::doubleValue)
                        .average()
                        .orElse(0) * 100.0
        ) / 100.0;
    }
}
