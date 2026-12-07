package com.interviewiq.backend.repository;

import com.interviewiq.backend.entity.ProjectInterviewSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProjectInterviewSessionRepository
        extends JpaRepository<ProjectInterviewSession, Long> {

    Optional<ProjectInterviewSession> findByIdAndUser_Id(
            Long sessionId,
            Long userId
    );

    List<ProjectInterviewSession> findAllByUser_IdOrderByCreatedAtDesc(
            Long userId
    );
}