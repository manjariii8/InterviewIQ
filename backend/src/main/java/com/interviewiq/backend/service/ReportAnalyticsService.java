
package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.ReportAnalyticsResponse;
import com.interviewiq.backend.entity.ExplainTechSession;
import com.interviewiq.backend.entity.InterviewQuestion;
import com.interviewiq.backend.entity.InterviewSession;
import com.interviewiq.backend.entity.User;
import com.interviewiq.backend.repository.ExplainTechSessionRepository;
import com.interviewiq.backend.repository.InterviewQuestionRepository;
import com.interviewiq.backend.repository.InterviewSessionRepository;
import com.interviewiq.backend.repository.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class ReportAnalyticsService {

    private final InterviewSessionRepository interviewSessionRepository;
    private final InterviewQuestionRepository interviewQuestionRepository;
    private final ExplainTechSessionRepository explainTechSessionRepository;
    private final UserRepository userRepository;

    public ReportAnalyticsService(
            InterviewSessionRepository interviewSessionRepository,
            InterviewQuestionRepository interviewQuestionRepository,
            ExplainTechSessionRepository explainTechSessionRepository,
            UserRepository userRepository
    ) {
        this.interviewSessionRepository = interviewSessionRepository;
        this.interviewQuestionRepository = interviewQuestionRepository;
        this.explainTechSessionRepository = explainTechSessionRepository;
        this.userRepository = userRepository;
    }

    public ReportAnalyticsResponse getAnalytics(String email) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new IllegalArgumentException("User not found.")
                );

        Long userId = user.getId();

        List<InterviewSession> interviews =
                interviewSessionRepository
                        .findAllByUser_IdOrderByCreatedAtDesc(userId);

        List<InterviewQuestion> answeredQuestions =
                interviewQuestionRepository
                        .findAnsweredQuestionsByUserId(userId);

        List<ExplainTechSession> explainSessions =
                explainTechSessionRepository
                        .findByUser_IdAndStatusOrderByCompletedAtAsc(
                                userId,
                                "COMPLETED"
                        );

        List<InterviewQuestion> scoredQuestions =
                answeredQuestions.stream()
                        .filter(q -> q.getScore() != null)
                        .toList();

        double averageTechnicalScore =
                average(scoredQuestions.stream()
                        .map(InterviewQuestion::getScore)
                        .toList());

        double technicalAccuracy =
                average(scoredQuestions.stream()
                        .map(InterviewQuestion::getTechnicalAccuracy)
                        .toList());

        double completeness =
                average(scoredQuestions.stream()
                        .map(InterviewQuestion::getCompleteness)
                        .toList());

        double reasoning =
                average(scoredQuestions.stream()
                        .map(InterviewQuestion::getReasoning)
                        .toList());

        double practicalApplication =
                average(scoredQuestions.stream()
                        .map(InterviewQuestion::getPracticalApplication)
                        .toList());

        List<ExplainTechSession> scoredExplainSessions =
                explainSessions.stream()
                        .filter(s -> s.getCommunicationScore() != null)
                        .toList();

        double averageCommunicationScore =
                average(scoredExplainSessions.stream()
                        .map(s -> s.getCommunicationScore().doubleValue())
                        .toList());

        ReportAnalyticsResponse.CommunicationBreakdown
                communicationBreakdown =
                new ReportAnalyticsResponse.CommunicationBreakdown(
                        averageInteger(scoredExplainSessions,
                                ExplainTechSession::getClarity),
                        averageInteger(scoredExplainSessions,
                                ExplainTechSession::getSentenceStructure),
                        averageInteger(scoredExplainSessions,
                                ExplainTechSession::getOrganization),
                        averageInteger(scoredExplainSessions,
                                ExplainTechSession::getProfessionalExpression)
                );

        Map<String, List<InterviewQuestion>> subjectGroups =
                scoredQuestions.stream()
                        .collect(Collectors.groupingBy(
                                q -> q.getSession().getSubject(),
                                LinkedHashMap::new,
                                Collectors.toList()
                        ));

        List<ReportAnalyticsResponse.SubjectPerformance>
                subjectPerformance =
                subjectGroups.entrySet().stream()
                        .map(entry ->
                                new ReportAnalyticsResponse.SubjectPerformance(
                                        entry.getKey(),
                                        average(entry.getValue().stream()
                                                .map(InterviewQuestion::getScore)
                                                .toList()),
                                        entry.getValue().size()
                                )
                        )
                        .toList();

        Map<Long, List<InterviewQuestion>> questionsBySession =
                scoredQuestions.stream()
                        .collect(Collectors.groupingBy(
                                q -> q.getSession().getId()
                        ));

        Map<Long, InterviewSession> sessionsById =
                interviews.stream()
                        .collect(Collectors.toMap(
                                InterviewSession::getId,
                                session -> session,
                                (first, second) -> first
                        ));

        List<ReportAnalyticsResponse.ProgressPoint> technicalProgress =
                new ArrayList<>();

        questionsBySession.forEach((sessionId, questions) -> {
            InterviewSession session = sessionsById.get(sessionId);

            if (session != null && session.getCreatedAt() != null) {
                technicalProgress.add(
                        new ReportAnalyticsResponse.ProgressPoint(
                                session.getCreatedAt(),
                                average(questions.stream()
                                        .map(InterviewQuestion::getScore)
                                        .toList())
                        )
                );
            }
        });

        technicalProgress.sort(
                Comparator.comparing(
                        ReportAnalyticsResponse.ProgressPoint::date
                )
        );

        List<ReportAnalyticsResponse.ProgressPoint>
                communicationProgress =
                scoredExplainSessions.stream()
                        .filter(s -> s.getCompletedAt() != null
                                || s.getCreatedAt() != null)
                        .map(s -> new ReportAnalyticsResponse.ProgressPoint(
                                s.getCompletedAt() != null
                                        ? s.getCompletedAt()
                                        : s.getCreatedAt(),
                                s.getCommunicationScore().doubleValue()
                        ))
                        .sorted(Comparator.comparing(
                                ReportAnalyticsResponse.ProgressPoint::date
                        ))
                        .toList();

        long completedInterviews = interviews.stream()
                .filter(s -> "COMPLETED".equalsIgnoreCase(s.getStatus()))
                .count();

        return new ReportAnalyticsResponse(
                interviews.size(),
                (int) completedInterviews,
                explainSessions.size(),
                averageTechnicalScore,
                averageCommunicationScore,
                new ReportAnalyticsResponse.TechnicalBreakdown(
                        technicalAccuracy,
                        completeness,
                        reasoning,
                        practicalApplication
                ),
                communicationBreakdown,
                subjectPerformance,
                technicalProgress,
                communicationProgress
        );
    }

    private double average(List<Double> values) {

        List<Double> validValues = values.stream()
                .filter(value -> value != null)
                .toList();

        if (validValues.isEmpty()) {
            return 0;
        }

        return round(validValues.stream()
                .mapToDouble(Double::doubleValue)
                .average()
                .orElse(0));
    }

    private double averageInteger(
            List<ExplainTechSession> sessions,
            java.util.function.Function<ExplainTechSession, Integer> getter
    ) {
        return average(sessions.stream()
                .map(getter)
                .filter(value -> value != null)
                .map(Integer::doubleValue)
                .toList());
    }

    private double round(double value) {
        return Math.round(value * 100.0) / 100.0;
    }
}
