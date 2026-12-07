
package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.InterviewQuestionResponse;
import com.interviewiq.backend.dto.StartInterviewRequest;
import com.interviewiq.backend.dto.InterviewDetailResponse;
import com.interviewiq.backend.entity.InterviewQuestion;
import com.interviewiq.backend.entity.InterviewSession;
import com.interviewiq.backend.entity.User;
import com.interviewiq.backend.repository.InterviewQuestionRepository;
import com.interviewiq.backend.repository.InterviewSessionRepository;
import com.interviewiq.backend.repository.UserRepository;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class InterviewSessionService {

    private final InterviewSessionRepository sessionRepository;
    private final UserRepository userRepository;
    private final InterviewQuestionRepository questionRepository;
    private final QuestionGenerationClient questionGenerationClient;

    public InterviewSessionService(
            InterviewSessionRepository sessionRepository,
            UserRepository userRepository,
            InterviewQuestionRepository questionRepository,
            QuestionGenerationClient questionGenerationClient
    ) {
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
        this.questionRepository = questionRepository;
        this.questionGenerationClient = questionGenerationClient;
    }

    // Create session and generate its initial questions
    @Transactional
    public InterviewDetailResponse createSession(
            StartInterviewRequest request,
            String email
    ) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "User not found"
                ));

        // Validate question count
        if (request.questionCount() < 5
                || request.questionCount() > 15) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Question count must be between 5 and 15"
            );
        }

        // Validate duration
        if (request.durationMinutes() < 15
                || request.durationMinutes() > 60) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Duration must be between 15 and 60 minutes"
            );
        }

        // Create interview session
        InterviewSession session = new InterviewSession(
                request.subject().trim(),
                request.difficulty().trim(),
                user,
                request.questionCount()
        );

        session.setQuestionCount(request.questionCount());
        session.setDurationMinutes(request.durationMinutes());

        // Save session first to obtain its ID
        InterviewSession savedSession =
                sessionRepository.save(session);

        // Generate questions using the evaluator service
        List<String> generatedQuestions =
                questionGenerationClient.generateQuestions(
                        savedSession.getSubject(),
                        savedSession.getDifficulty(),
                        savedSession.getQuestionCount()
                );

        // Create question entities linked to this session
        List<InterviewQuestion> questions =
                java.util.stream.IntStream.range(
                                0, generatedQuestions.size()
                        )
                        .mapToObj(index -> new InterviewQuestion(
                                savedSession,
                                index + 1,
                                generatedQuestions.get(index)
                        ))
                        .toList();

        // Persist generated questions
        List<InterviewQuestion> savedQuestions =
                questionRepository.saveAll(questions);

        // Convert entities to response DTOs
        List<InterviewQuestionResponse> questionResponses =
                savedQuestions.stream()
                        .map(InterviewQuestionResponse::from)
                        .toList();

        // Return session with actual saved questions
        return InterviewDetailResponse.from(
                savedSession,
                questionResponses
        );
    }

    // Retrieve only the logged-in user's interview sessions
    public List<InterviewDetailResponse> getAllSessions(
            String email
    ) {

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "User not found"
                ));

        return sessionRepository
                .findAllByUser_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(session -> InterviewDetailResponse.from(
                        session,
                        List.of()
                ))
                .toList();
    }

    // Retrieve a specific session with its questions
    @Transactional(readOnly = true)
    public InterviewDetailResponse getSession(
            Long sessionId,
            String email
    ) {

        InterviewSession session = sessionRepository
                .findByIdAndUser_Email(sessionId, email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Interview session not found"
                ));

        List<InterviewQuestionResponse> questions =
                questionRepository
                        .findAllBySession_IdOrderByQuestionNumberAsc(sessionId)
                        .stream()
                        .map(InterviewQuestionResponse::from)
                        .toList();

        return InterviewDetailResponse.from(session, questions);
    }
}
