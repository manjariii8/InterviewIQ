package com.interviewiq.backend.service;

import com.interviewiq.backend.dto.ProjectExtractionAIResponse;
import com.interviewiq.backend.dto.ProjectProfileResponse;
import com.interviewiq.backend.entity.ProjectProfile;
import com.interviewiq.backend.entity.User;
import com.interviewiq.backend.repository.ProjectProfileRepository;
import com.interviewiq.backend.repository.UserRepository;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.List;

@Service
public class ProjectCoachService {

    private final UserRepository userRepository;
    private final ProjectProfileRepository projectRepository;

    private final RestClient evaluatorClient;
    private final String evaluatorSecret;

    public ProjectCoachService(
            UserRepository userRepository,
            ProjectProfileRepository projectRepository,
            @Value("${evaluator.url}") String evaluatorUrl,
            @Value("${evaluator.secret}") String evaluatorSecret
    ) {
        this.userRepository = userRepository;
        this.projectRepository = projectRepository;
        this.evaluatorSecret = evaluatorSecret;

        this.evaluatorClient = RestClient.builder()
                .baseUrl(evaluatorUrl)
                .build();
    }

    // -----------------------------------------
    // UPLOAD RESUME AND EXTRACT PROJECTS
    // -----------------------------------------

    public List<ProjectProfileResponse> uploadResume(
            MultipartFile file,
            String email
    ) {

        User user = getUser(email);

        validateResume(file);

        String resumeText = extractPdfText(file);

        if (resumeText.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "No readable text found in this PDF. Please upload a text-based resume."
            );
        }

        if (resumeText.length() > 40000) {
            resumeText = resumeText.substring(0, 40000);
        }

        ProjectExtractionAIResponse aiResponse =
                evaluatorClient.post()
                        .uri("/project-coach/extract")
                        .header("x-evaluator-secret", evaluatorSecret)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(new ResumeExtractionRequest(resumeText))
                        .retrieve()
                        .body(ProjectExtractionAIResponse.class);

        if (aiResponse == null ||
                aiResponse.projects() == null ||
                aiResponse.projects().isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "No projects could be identified in your resume."
            );
        }

        String resumeName = file.getOriginalFilename() == null
                ? "resume.pdf"
                : file.getOriginalFilename();

        List<ProjectProfile> savedProjects =
                aiResponse.projects()
                        .stream()
                        .filter(project ->
                                project.projectName() != null &&
                                        !project.projectName().isBlank()
                        )
                        .map(project -> {

                            String description =
                                    project.description() == null
                                            ? ""
                                            : project.description().trim();

                            String technologies =
                                    project.technologies() == null
                                            ? ""
                                            : String.join(
                                            ", ",
                                            project.technologies()
                                    );

                            return new ProjectProfile(
                                    user,
                                    project.projectName().trim(),
                                    description,
                                    technologies,
                                    resumeName
                            );
                        })
                        .toList();

        if (savedProjects.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "The AI could not extract valid project details."
            );
        }

        return projectRepository.saveAll(savedProjects)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // -----------------------------------------
    // GET EXTRACTED PROJECTS
    // -----------------------------------------

    public List<ProjectProfileResponse> getProjects(String email) {

        User user = getUser(email);

        return projectRepository
                .findAllByUser_IdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    // -----------------------------------------
    // DELETE A PROJECT
    // -----------------------------------------

    public void deleteProject(Long projectId, String email) {

        User user = getUser(email);

        ProjectProfile project = projectRepository
                .findByIdAndUser_Id(projectId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Project not found"
                ));

        projectRepository.delete(project);
    }

    // -----------------------------------------
    // PDF VALIDATION
    // -----------------------------------------

    private void validateResume(MultipartFile file) {

        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please upload your resume PDF."
            );
        }

        if (file.getSize() > 10 * 1024 * 1024) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Resume size must not exceed 10 MB."
            );
        }

        String filename = file.getOriginalFilename();

        if (filename == null ||
                !filename.toLowerCase().endsWith(".pdf")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Only PDF resumes are supported."
            );
        }

        String contentType = file.getContentType();

        if (contentType != null &&
                !contentType.equalsIgnoreCase("application/pdf") &&
                !contentType.equalsIgnoreCase("application/octet-stream")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid PDF file type."
            );
        }
    }

    // -----------------------------------------
    // EXTRACT TEXT FROM PDF
    // -----------------------------------------

    private String extractPdfText(MultipartFile file) {

        try (PDDocument document =
                     Loader.loadPDF(file.getBytes())) {

            if (document.isEncrypted()) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Password-protected PDFs are not supported."
                );
            }

            if (document.getNumberOfPages() > 20) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Resume PDF must not exceed 20 pages."
                );
            }

            PDFTextStripper stripper = new PDFTextStripper();

            return stripper.getText(document).trim();

        } catch (ResponseStatusException exception) {
            throw exception;
        } catch (IOException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unable to read this PDF. Please upload a valid resume.",
                    exception
            );
        }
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

    private ProjectProfileResponse toResponse(
            ProjectProfile project
    ) {

        List<String> technologies =
                project.getTechnologies() == null ||
                        project.getTechnologies().isBlank()
                        ? List.of()
                        : List.of(
                        project.getTechnologies().split("\\s*,\\s*")
                );

        return new ProjectProfileResponse(
                project.getId(),
                project.getProjectName(),
                project.getDescription(),
                technologies,
                project.getSourceResumeName(),
                project.getCreatedAt()
        );
    }

    private record ResumeExtractionRequest(String resumeText) {
    }
}