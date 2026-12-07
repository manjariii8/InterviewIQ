
package com.interviewiq.backend.repository;

import com.interviewiq.backend.entity.ExplainTechSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExplainTechSessionRepository
        extends JpaRepository<ExplainTechSession, Long> {

    List<ExplainTechSession> findByUser_IdOrderByCreatedAtDesc(
            Long userId
    );

    Optional<ExplainTechSession> findByIdAndUser_Id(
            Long sessionId,
            Long userId
    );

    List<ExplainTechSession>
    findByUser_IdAndStatusOrderByCompletedAtAsc(
            Long userId,
            String status
    );
}
