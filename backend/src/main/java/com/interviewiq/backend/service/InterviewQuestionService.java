
package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.AiEvaluation;
import com.interviewiq.backend.dto.InterviewQuestionResponse;
import com.interviewiq.backend.dto.SubmitAnswerRequest;
import com.interviewiq.backend.entity.InterviewQuestion;
import com.interviewiq.backend.entity.InterviewSession;
import com.interviewiq.backend.repository.InterviewQuestionRepository;
import com.interviewiq.backend.repository.InterviewSessionRepository;

import jakarta.transaction.Transactional;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@Service
public class InterviewQuestionService {

    private final InterviewQuestionRepository questionRepository;
    private final InterviewSessionRepository sessionRepository;
    private final AiEvaluationClient aiEvaluationClient;

    public InterviewQuestionService(
            InterviewQuestionRepository questionRepository,
            InterviewSessionRepository sessionRepository,
            AiEvaluationClient aiEvaluationClient
    ) {
        this.questionRepository = questionRepository;
        this.sessionRepository = sessionRepository;
        this.aiEvaluationClient = aiEvaluationClient;
    }

    @Transactional
    public InterviewQuestion registerActualQuestion(
            Long sessionId,
            Long userId,
            int questionNumber,
            String actualQuestion
    ) {

        if (actualQuestion == null || actualQuestion.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Actual question cannot be empty."
            );
        }

        if (questionNumber < 1) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Question number must be positive."
            );
        }

        InterviewSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Interview session not found."
                ));

        if (!Objects.equals(session.getUser().getId(), userId)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot register questions for this interview."
            );
        }

        if (questionNumber > session.getQuestionCount()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Question number exceeds the configured interview question count."
            );
        }

        List<InterviewQuestion> actualQuestions =
                questionRepository
                        .findAllBySession_IdAndActuallyAskedTrueOrderByQuestionNumberAsc(
                                sessionId
                        );

        var existingNumberedQuestion =
                questionRepository.findBySession_IdAndQuestionNumber(
                        sessionId,
                        questionNumber
                );

        // Handle retry of an already registered question.
        if (existingNumberedQuestion.isPresent()) {

            InterviewQuestion existing = existingNumberedQuestion.get();

            if (existing.isActuallyAsked()
                    && existing.getQuestionText().equals(actualQuestion.trim())) {
                return existing;
            }

            if (existing.isActuallyAsked()) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "A different actual question is already registered for this question number."
                );
            }
        }

        // Enforce sequential registration of main questions.
        int expectedQuestionNumber = actualQuestions.size() + 1;

        if (questionNumber != expectedQuestionNumber) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Expected main question number "
                            + expectedQuestionNumber
                            + " but received "
                            + questionNumber
            );
        }

        InterviewQuestion question;

        if (existingNumberedQuestion.isPresent()) {

            // Reuse the pre-generated placeholder.
            question = existingNumberedQuestion.get();
            question.updateActualQuestion(actualQuestion.trim());

        } else {

            // Create a new record only if no placeholder exists.
            question = new InterviewQuestion(
                    session,
                    questionNumber,
                    actualQuestion.trim()
            );

            question.updateActualQuestion(actualQuestion.trim());
        }

        return questionRepository.save(question);
    }


    @Transactional
    public AiEvaluation submitAnswer(
            Long questionId,
            SubmitAnswerRequest request,
            String email
    ) {

        // 1. Find the question.
        InterviewQuestion question = questionRepository.findById(questionId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Interview question not found"
                ));

        // 2. Verify question ownership.
        String ownerEmail = question.getSession()
                .getUser()
                .getEmail();

        if (ownerEmail == null || !ownerEmail.equalsIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot submit an answer for this question"
            );
        }

        // 3. Only evaluate questions actually asked by the interviewer.
        if (!question.isActuallyAsked()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "This question was not actually asked during the interview."
            );
        }

        // 4. Clean the submitted answer.
        String answer = request.answerText().trim();

        // 5. Ask the AI to evaluate the answer.
        AiEvaluation evaluation = aiEvaluationClient.evaluate(
                question.getQuestionText(),
                answer,
                question.getSession().getSubject(),
                question.getSession().getDifficulty()
        );

        // 6. Ensure that the AI returned valid scores.
        validateEvaluation(evaluation);

        // 7. Save answer and evaluation in the question entity.
        question.setEvaluation(
                answer,
                evaluation.score(),
                evaluation.technicalAccuracy(),
                evaluation.completeness(),
                evaluation.reasoning(),
                evaluation.practicalApplication(),
                evaluation.evidence(),
                evaluation.feedback(),
                String.join("\n", evaluation.strengths()),
                String.join("\n", evaluation.improvements()),
                evaluation.referenceAnswer()
        );

        // 8. Persist the updated question.
        questionRepository.save(question);

        return evaluation;
    }


    public List<InterviewQuestionResponse> getSessionQuestions(
            Long sessionId,
            String email
    ) {

        // Verify session ownership.
        InterviewSession session = sessionRepository
                .findByIdAndUser_Email(sessionId, email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Interview session not found"
                ));

        // Fetch only main questions actually asked during the interview.
        List<InterviewQuestion> questions =
                questionRepository
                        .findAllBySession_IdAndActuallyAskedTrueOrderByQuestionNumberAsc(
                                session.getId()
                        );

        return questions.stream()
                .map(InterviewQuestionResponse::from)
                .toList();
    }


    private void validateEvaluation(AiEvaluation evaluation) {

        if (evaluation == null) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI evaluation could not be generated"
            );
        }

        validateScore(evaluation.score());
        validateScore(evaluation.technicalAccuracy());
        validateScore(evaluation.completeness());
        validateScore(evaluation.reasoning());
        validateScore(evaluation.practicalApplication());
    }


    private void validateScore(Double score) {

        if (score == null || !Double.isFinite(score)
                || score < 0 || score > 100) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "AI returned an invalid evaluation score"
            );
        }
    }
}
