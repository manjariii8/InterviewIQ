package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.*;
import com.interviewiq.backend.entity.*;
import com.interviewiq.backend.repository.*;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ProjectInterviewService {

    private final UserRepository userRepository;
    private final ProjectProfileRepository projectRepository;
    private final ProjectInterviewSessionRepository sessionRepository;

    private final RestClient evaluatorClient;
    private final String evaluatorSecret;

    public ProjectInterviewService(
            UserRepository userRepository,
            ProjectProfileRepository projectRepository,
            ProjectInterviewSessionRepository sessionRepository,
            @Value("${evaluator.url}") String evaluatorUrl,
            @Value("${evaluator.secret}") String evaluatorSecret
    ) {
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.sessionRepository = sessionRepository;
        this.evaluatorSecret = evaluatorSecret;

        this.evaluatorClient = RestClient.builder()
                .baseUrl(evaluatorUrl)
                .build();
    }

    // -----------------------------------------
    // START INTERVIEW
    // -----------------------------------------

    public ProjectInterviewStartResponse startInterview(
            ProjectInterviewStartRequest request,
            String email
    ) {

        User user = getUser(email);

        if (request.projectId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Project ID is required"
            );
        }

        int totalQuestions = request.totalQuestions() == null
                ? 8
                : request.totalQuestions();

        if (!List.of(5, 8, 10).contains(totalQuestions)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Question count must be 5, 8, or 10."
            );
        }


        ProjectProfile project = projectRepository
                .findByIdAndUser_Id(request.projectId(), user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Project not found"
                ));

        String difficulty = request.difficulty() == null
                ? "Intermediate"
                : request.difficulty().trim();

        if (!List.of("Beginner", "Intermediate", "Advanced")
                .contains(difficulty)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid difficulty level"
            );
        }

        ProjectStartAIResponse aiResponse =
                evaluatorClient.post()
                        .uri("/project-coach/interview/start")
                        .header("x-evaluator-secret", evaluatorSecret)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(new ProjectStartAIRequest(
                                project.getProjectName(),
                                project.getDescription(),
                                project.getTechnologies(),
                                difficulty
                        ))
                        .retrieve()
                        .body(ProjectStartAIResponse.class);

        if (aiResponse == null ||
                aiResponse.firstQuestion() == null ||
                aiResponse.firstQuestion().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to generate the first project interview question"
            );
        }

        ProjectInterviewSession session =
                new ProjectInterviewSession(
                        user,
                        project,
                        difficulty,
                        aiResponse.firstQuestion(),
                        totalQuestions
                );

        session.setConversation(
                "INTERVIEWER: " + aiResponse.firstQuestion() + "\n"
        );

        sessionRepository.save(session);

        return new ProjectInterviewStartResponse(
                session.getId(),
                project.getProjectName(),
                session.getCurrentQuestion(),
                session.getCurrentQuestionNumber(),
                session.getTotalQuestions()
        );
    }

    // -----------------------------------------
    // PROCESS ANSWER AND GENERATE FOLLOW-UP
    // -----------------------------------------

    public ProjectInterviewTurnResponse processTurn(
            Long sessionId,
            ProjectInterviewTurnRequest request,
            String email
    ) {

        User user = getUser(email);

        ProjectInterviewSession session =
                getSession(sessionId, user.getId());

        if (!"ACTIVE".equals(session.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This interview has already been completed"
            );
        }

        if (request.answerText() == null ||
                request.answerText().isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Answer cannot be empty"
            );
        }

        String answer = request.answerText().trim();
        String evaluatedQuestion = session.getCurrentQuestion();

        if (answer.length() > 10000) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Answer is too long"
            );
        }

        ProjectProfile project = session.getProject();

        ProjectTurnAIResponse aiResponse =
                evaluatorClient.post()
                        .uri("/project-coach/interview/turn")
                        .header("x-evaluator-secret", evaluatorSecret)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(new ProjectTurnAIRequest(
                                project.getProjectName(),
                                project.getDescription(),
                                project.getTechnologies(),
                                session.getDifficulty(),
                                session.getConversation(),
                                evaluatedQuestion,
                                answer,
                                session.getCurrentQuestionNumber(),
                                session.getTotalQuestions()
                        ))
                        .retrieve()
                        .body(ProjectTurnAIResponse.class);

        if (aiResponse == null ||
                aiResponse.feedback() == null ||
                aiResponse.score() < 0 ||
                aiResponse.score() > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to evaluate your answer"
            );
        }

        boolean complete =
                session.getCurrentQuestionNumber()
                        >= session.getTotalQuestions();

        String nextQuestion = complete
                ? null
                : aiResponse.nextQuestion();

        if (!complete &&
                (nextQuestion == null || nextQuestion.isBlank())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "AI could not generate the next question"
            );
        }

        String updatedConversation =
                session.getConversation()
                        + "CANDIDATE: " + answer + "\n"
                        + "EVALUATION: " + aiResponse.feedback() + "\n"
                        + "ANSWER SCORE: " + aiResponse.score() + "\n";

        if (nextQuestion != null) {
            updatedConversation +=
                    "INTERVIEWER: " + nextQuestion + "\n";
        }

        session.setConversation(updatedConversation);

        if (!complete) {
            session.setCurrentQuestion(nextQuestion);
            session.setCurrentQuestionNumber(
                    session.getCurrentQuestionNumber() + 1
            );
        }

        sessionRepository.save(session);

        return new ProjectInterviewTurnResponse(
                evaluatedQuestion,
                answer,
                aiResponse.score(),
                aiResponse.feedback(),
                nextQuestion,
                complete
                        ? session.getCurrentQuestionNumber()
                        : session.getCurrentQuestionNumber(),
                session.getTotalQuestions(),
                complete
        );
    }

    // -----------------------------------------
    // FINISH INTERVIEW AND GENERATE REPORT
    // -----------------------------------------

    public ProjectInterviewReportResponse finishInterview(
            Long sessionId,
            String email
    ) {

        User user = getUser(email);

        ProjectInterviewSession session =
                getSession(sessionId, user.getId());

        if ("COMPLETED".equals(session.getStatus())) {
            return toReport(session);
        }

        ProjectProfile project = session.getProject();

        ProjectFinishAIResponse aiResponse =
                evaluatorClient.post()
                        .uri("/project-coach/interview/finish")
                        .header("x-evaluator-secret", evaluatorSecret)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(new ProjectFinishAIRequest(
                                project.getProjectName(),
                                project.getDescription(),
                                project.getTechnologies(),
                                session.getConversation()
                        ))
                        .retrieve()
                        .body(ProjectFinishAIResponse.class);

        if (aiResponse == null ||
                !validScore(aiResponse.overallScore()) ||
                !validScore(aiResponse.technicalUnderstanding()) ||
                !validScore(aiResponse.architectureKnowledge()) ||
                !validScore(aiResponse.technologyDecisions()) ||
                !validScore(aiResponse.problemSolving()) ||
                !validScore(aiResponse.communication())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Unable to generate the final interview report"
            );
        }

        session.complete(
                aiResponse.overallScore(),
                aiResponse.technicalUnderstanding(),
                aiResponse.architectureKnowledge(),
                aiResponse.technologyDecisions(),
                aiResponse.problemSolving(),
                aiResponse.communication(),
                aiResponse.feedback(),
                joinList(aiResponse.strengths()),
                joinList(aiResponse.improvements())
        );

        sessionRepository.save(session);

        return toReport(session);
    }

    // -----------------------------------------
    // GET INTERVIEW HISTORY
    // -----------------------------------------

    public List<ProjectInterviewHistoryResponse> getHistory(
            String email
    ) {

        User user = getUser(email);

        return sessionRepository
                .findAllByUser_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(session -> new ProjectInterviewHistoryResponse(
                        session.getId(),
                        session.getProject().getProjectName(),
                        session.getDifficulty(),
                        session.getStatus(),
                        session.getOverallScore(),
                        session.getCreatedAt(),
                        session.getCompletedAt()
                ))
                .toList();
    }

    // -----------------------------------------
    // GET A SAVED REPORT
    // -----------------------------------------

    public ProjectInterviewReportResponse getReport(
            Long sessionId,
            String email
    ) {

        User user = getUser(email);

        ProjectInterviewSession session =
                getSession(sessionId, user.getId());

        if (!"COMPLETED".equals(session.getStatus())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This interview does not have a completed report yet"
            );
        }

        return toReport(session);
    }

    // -----------------------------------------
    // HELPERS
    // -----------------------------------------

    private User getUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private ProjectInterviewSession getSession(
            Long sessionId,
            Long userId
    ) {
        return sessionRepository
                .findByIdAndUser_Id(sessionId, userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Project interview session not found"
                ));
    }

    private boolean validScore(int score) {
        return score >= 0 && score <= 100;
    }

    private String joinList(List<String> values) {
        return values == null
                ? ""
                : String.join("\n", values);
    }

    private List<String> parseList(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }

        return Arrays.stream(value.split("\\R"))
                .map(String::trim)
                .filter(item -> !item.isBlank())
                .toList();
    }

    private List<ProjectInterviewQuestionDetail> parseQuestionDetails(
            String conversation
    ) {
        if (conversation == null || conversation.isBlank()) {
            return List.of();
        }

        Pattern pattern = Pattern.compile(
                "(?m)^(INTERVIEWER|CANDIDATE|EVALUATION|ANSWER SCORE):[ \\t]*"
        );

        Matcher matcher = pattern.matcher(conversation);

        List<Integer> starts = new ArrayList<>();
        List<Integer> ends = new ArrayList<>();
        List<String> types = new ArrayList<>();

        while (matcher.find()) {
            starts.add(matcher.start());
            ends.add(matcher.end());
            types.add(matcher.group(1));
        }

        List<QuestionAccumulator> questions = new ArrayList<>();

        QuestionAccumulator current = null;

        for (int i = 0; i < starts.size(); i++) {

            int contentEnd = i + 1 < starts.size()
                    ? starts.get(i + 1)
                    : conversation.length();

            String value = conversation
                    .substring(ends.get(i), contentEnd)
                    .trim();

            String type = types.get(i);

            switch (type) {

                case "INTERVIEWER" -> {
                    if (!value.isBlank()) {
                        current = new QuestionAccumulator(value);
                        questions.add(current);
                    }
                }

                case "CANDIDATE" -> {
                    if (current != null) {
                        current.answer = value;
                    }
                }

                case "EVALUATION" -> {
                    if (current != null) {
                        current.feedback = value;
                    }
                }

                case "ANSWER SCORE" -> {
                    if (current != null) {
                        try {
                            int score = Integer.parseInt(value);
                            if (score >= 0 && score <= 100) {
                                current.score = score;
                            }
                        } catch (NumberFormatException ignored) {
                            current.score = null;
                        }
                    }
                }
            }
        }

        List<ProjectInterviewQuestionDetail> result = new ArrayList<>();

        for (int i = 0; i < questions.size(); i++) {

            QuestionAccumulator question = questions.get(i);

            result.add(new ProjectInterviewQuestionDetail(
                    i + 1,
                    question.question,
                    question.answer,
                    question.score,
                    question.feedback
            ));
        }

        return result;
    }

    private static class QuestionAccumulator {

        private final String question;
        private String answer = "";
        private Integer score;
        private String feedback = "";

        private QuestionAccumulator(String question) {
            this.question = question;
        }
    }



    private ProjectInterviewReportResponse toReport(
            ProjectInterviewSession session
    ) {
        return new ProjectInterviewReportResponse(
                session.getId(),
                session.getProject().getProjectName(),
                session.getDifficulty(),
                session.getStatus(),

                session.getOverallScore() == null
                        ? 0 : session.getOverallScore(),

                session.getTechnicalUnderstanding() == null
                        ? 0 : session.getTechnicalUnderstanding(),

                session.getArchitectureKnowledge() == null
                        ? 0 : session.getArchitectureKnowledge(),

                session.getTechnologyDecisions() == null
                        ? 0 : session.getTechnologyDecisions(),

                session.getProblemSolving() == null
                        ? 0 : session.getProblemSolving(),

                session.getCommunication() == null
                        ? 0 : session.getCommunication(),

                session.getFeedback(),
                parseList(session.getStrengths()),
                parseList(session.getImprovements()),

                parseQuestionDetails(session.getConversation()),

                session.getCreatedAt(),
                session.getCompletedAt()
        );
    }


    // -----------------------------------------
    // INTERNAL EVALUATOR DTOs
    // -----------------------------------------

    private record ProjectStartAIRequest(
            String projectName,
            String description,
            String technologies,
            String difficulty
    ) {}

    private record ProjectStartAIResponse(
            String firstQuestion
    ) {}

    private record ProjectTurnAIRequest(
            String projectName,
            String description,
            String technologies,
            String difficulty,
            String conversation,
            String currentQuestion,
            String answerText,
            int questionNumber,
            int totalQuestions
    ) {}

    private record ProjectTurnAIResponse(
            int score,
            String feedback,
            String nextQuestion
    ) {}

    private record ProjectFinishAIRequest(
            String projectName,
            String description,
            String technologies,
            String conversation
    ) {}

    private record ProjectFinishAIResponse(
            int overallScore,
            int technicalUnderstanding,
            int architectureKnowledge,
            int technologyDecisions,
            int problemSolving,
            int communication,
            String feedback,
            List<String> strengths,
            List<String> improvements
    ) {}
}