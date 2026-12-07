
package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.AiEvaluation;
import com.interviewiq.backend.dto.InterviewQuestionResponse;
import com.interviewiq.backend.dto.SubmitAnswerRequest;
import com.interviewiq.backend.service.InterviewQuestionService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/questions")
public class InterviewQuestionController {

    private final InterviewQuestionService questionService;

    public InterviewQuestionController(
            InterviewQuestionService questionService
    ) {
        this.questionService = questionService;
    }

    // Submit an answer and receive its AI evaluation.
    @PostMapping("/{questionId}/answer")
    @ResponseStatus(HttpStatus.OK)
    public AiEvaluation submitAnswer(
            @PathVariable Long questionId,
            @Valid @RequestBody SubmitAnswerRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {

        return questionService.submitAnswer(
                questionId,
                request,
                jwt.getSubject()
        );
    }

    // Retrieve all questions and their evaluation data for an interview.
    @GetMapping("/session/{sessionId}")
    public List<InterviewQuestionResponse> getSessionQuestions(
            @PathVariable Long sessionId,
            @AuthenticationPrincipal Jwt jwt
    ) {

        return questionService.getSessionQuestions(
                sessionId,
                jwt.getSubject()
        );
    }
}
