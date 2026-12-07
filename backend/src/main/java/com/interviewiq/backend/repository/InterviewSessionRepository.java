
package com.interviewiq.backend.repository;

import com.interviewiq.backend.entity.InterviewSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface InterviewSessionRepository
        extends JpaRepository<InterviewSession, Long> {

    List<InterviewSession> findAllByUser_IdOrderByCreatedAtDesc(
            Long userId
    );

    Optional<InterviewSession> findByIdAndUser_Id(
            Long id,
            Long userId
    );

    Optional<InterviewSession> findByIdAndUser_Email(
            Long id,
            String email
    );

}
