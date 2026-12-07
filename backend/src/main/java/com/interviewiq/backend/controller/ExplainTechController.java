
package com.interviewiq.backend.controller;

import com.interviewiq.backend.dto.*;
import com.interviewiq.backend.service.ExplainTechService;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/explain-tech")
public class ExplainTechController {

    private final ExplainTechService explainTechService;

    public ExplainTechController(ExplainTechService explainTechService) {
        this.explainTechService = explainTechService;
    }

    // -----------------------------------------
    // START A NEW PRACTICE SESSION
    // POST /api/explain-tech/start
    // -----------------------------------------

    @PostMapping("/start")
    public ResponseEntity<ExplainTechStartResponse> startSession(
            Authentication authentication
    ) {
        ExplainTechStartResponse response =
                explainTechService.startSession(authentication.getName());

        return ResponseEntity.ok(response);
    }

    // -----------------------------------------
    // SEND STUDENT'S SPOKEN ANSWER
    // POST /api/explain-tech/{id}/turn
    // -----------------------------------------

    @PostMapping("/{id}/turn")
    public ResponseEntity<ExplainTechTurnResponse> processTurn(
            @PathVariable Long id,
            @RequestBody ExplainTechTurnRequest request,
            Authentication authentication
    ) {
        ExplainTechTurnResponse response =
                explainTechService.processTurn(
                        id,
                        request,
                        authentication.getName()
                );

        return ResponseEntity.ok(response);
    }

    // -----------------------------------------
    // FINISH SESSION AND GENERATE REPORT
    // POST /api/explain-tech/{id}/finish
    // -----------------------------------------

    @PostMapping("/{id}/finish")
    public ResponseEntity<ExplainTechFinishResponse> finishSession(
            @PathVariable Long id,
            Authentication authentication
    ) {
        ExplainTechFinishResponse response =
                explainTechService.finishSession(
                        id,
                        authentication.getName()
                );

        return ResponseEntity.ok(response);
    }

    // -----------------------------------------
    // GET ALL USER'S PRACTICE SESSIONS
    // GET /api/explain-tech/history
    // -----------------------------------------

    @GetMapping("/history")
    public ResponseEntity<List<ExplainTechHistoryResponse>> getHistory(
            Authentication authentication
    ) {
        List<ExplainTechHistoryResponse> history =
                explainTechService.getHistory(authentication.getName());

        return ResponseEntity.ok(history);
    }
    @GetMapping("/{id}")
    public ResponseEntity<ExplainTechDetailResponse> getSessionDetails(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(
                explainTechService.getSessionDetails(
                        id,
                        authentication.getName()
                )
        );
    }
}
