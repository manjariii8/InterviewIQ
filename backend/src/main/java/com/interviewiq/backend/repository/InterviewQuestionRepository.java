
package com.interviewiq.backend.repository;

import com.interviewiq.backend.entity.InterviewQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface InterviewQuestionRepository
        extends JpaRepository<InterviewQuestion, Long> {

    List<InterviewQuestion> findAllBySession_IdOrderByQuestionNumberAsc(
            Long sessionId
    );

    Optional<InterviewQuestion> findFirstBySession_IdOrderByQuestionNumberDesc(
            Long sessionId
    );

    Optional<InterviewQuestion> findBySession_IdAndQuestionNumber(
            Long sessionId,
            int questionNumber
    );

    List<InterviewQuestion> findAllBySession_IdAndActuallyAskedTrueOrderByQuestionNumberAsc(
            Long sessionId
    );

    @Query("""
            SELECT q
            FROM InterviewQuestion q
            JOIN q.session s
            WHERE s.user.id = :userId
              AND q.actuallyAsked = true
              AND q.answerText IS NOT NULL
              AND TRIM(q.answerText) <> ''
            ORDER BY s.createdAt ASC, q.questionNumber ASC
            """)
    List<InterviewQuestion> findAnsweredQuestionsByUserId(
            @Param("userId") Long userId
    );
}
