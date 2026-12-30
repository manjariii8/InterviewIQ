package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.AiEvaluation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class AiEvaluationClient {

    private final RestClient restClient;
    private final String evaluatorSecret;

    public AiEvaluationClient(
            RestClient.Builder builder,
            @Value("${evaluator.url:http://localhost:8091}") String evaluatorUrl,
            @Value("${evaluator.secret}") String evaluatorSecret
    ) {
        this.restClient = builder
                .baseUrl(evaluatorUrl)
                .build();

        this.evaluatorSecret = evaluatorSecret;
    }

    public AiEvaluation evaluate(
            String questionText,
            String answerText,
            String subject,
            String difficulty
    ) {
        EvaluationRequest request = new EvaluationRequest(
                questionText,
                answerText,
                subject,
                difficulty
        );

        AiEvaluation result = restClient.post()
                .uri("/evaluate")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Evaluator-Secret", evaluatorSecret)
                .body(request)
                .retrieve()
                .body(AiEvaluation.class);

        if (result == null) {
            throw new IllegalStateException(
                    "AI evaluator returned an empty response."
            );
        }

        return result;
    }

    private record EvaluationRequest(
            String questionText,
            String answerText,
            String subject,
            String difficulty
    ) {}
}