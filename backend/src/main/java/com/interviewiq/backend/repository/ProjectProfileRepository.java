package com.interviewiq.backend.repository;

import com.interviewiq.backend.entity.ProjectProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProjectProfileRepository
        extends JpaRepository<ProjectProfile, Long> {

    List<ProjectProfile> findAllByUser_IdOrderByCreatedAtDesc(
            Long userId
    );

    Optional<ProjectProfile> findByIdAndUser_Id(
            Long projectId,
            Long userId
    );
}