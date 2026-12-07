
package com.interviewiq.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.List;

@Component
public class QuestionGenerationClient {

    private final RestClient restClient;
    private final String evaluatorSecret;

    public QuestionGenerationClient(
            RestClient.Builder builder,
            @Value("${interviewiq.evaluator.url:http://localhost:8091}")
            String evaluatorUrl,
            @Value("${interviewiq.evaluator.secret}")
            String evaluatorSecret
    ) {
        this.restClient = builder
                .baseUrl(evaluatorUrl)
                .build();

        this.evaluatorSecret = evaluatorSecret;
    }

    public List<String> generateQuestions(
            String subject,
            String difficulty,
            int questionCount
    ) {

        QuestionGenerationRequest request =
                new QuestionGenerationRequest(
                        subject,
                        difficulty,
                        questionCount
                );

        QuestionGenerationResponse response = restClient.post()
                .uri("/generate-questions")
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Evaluator-Secret", evaluatorSecret)
                .body(request)
                .retrieve()
                .body(QuestionGenerationResponse.class);

        if (response == null || response.questions() == null) {
            throw new IllegalStateException(
                    "AI question generator returned an empty response"
            );
        }

        if (response.questions().size() != questionCount) {
            throw new IllegalStateException(
                    "AI generated " + response.questions().size()
                            + " questions, but " + questionCount
                            + " were requested"
            );
        }

        if (response.questions().stream().anyMatch(
                question -> question == null || question.isBlank()
        )) {
            throw new IllegalStateException(
                    "AI generated an empty interview question"
            );
        }

        return response.questions();
    }

    private record QuestionGenerationRequest(
            String subject,
            String difficulty,
            int questionCount
    ) {}

    private record QuestionGenerationResponse(
            List<String> questions
    ) {}
}
