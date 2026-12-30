"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthHeaders } from "../lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

interface Project {
  id: number;
  projectName: string;
  description: string;
  technologies: string[];
  sourceResumeName: string;
  createdAt: string;
}

interface InterviewStartResponse {
  sessionId: number;
  projectName: string;
  firstQuestion: string;
  currentQuestionNumber: number;
  totalQuestions: number;
}

export default function ProjectCoachPage() {
  const router = useRouter();

  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<number | null>(null);
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [totalQuestions, setTotalQuestions] = useState(8);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [startingInterview, setStartingInterview] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchProjects();
  }, []);

  async function fetchProjects() {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/api/project-coach/projects`, {
        method: "GET",
        headers: getAuthHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load your projects.");
      }

      setProjects(data);

      if (data.length > 0) {
        setSelectedProject((previous) => previous ?? data[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleUpload() {
    if (!selectedFile) {
      setError("Please select a PDF resume first.");
      return;
    }

    if (selectedFile.type !== "application/pdf") {
      setError("Only PDF files are supported.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("The PDF must be smaller than 10 MB.");
      return;
    }

    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const headers = new Headers(getAuthHeaders());
      headers.delete("Content-Type");

      const response = await fetch(`${API_URL}/api/project-coach/resume`, {
        method: "POST",
        headers,
        body: formData,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.message ||
            result?.error ||
            "Resume upload failed. Please try again.",
        );
      }

      setSuccess(
        "Resume processed successfully. Your projects have been extracted.",
      );

      setSelectedFile(null);

      await fetchProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume upload failed.");
    } finally {
      setUploading(false);
    }
  }

  async function handleStartInterview() {
    if (!selectedProject) {
      setError("Please select a project first.");
      return;
    }

    setStartingInterview(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API_URL}/api/project-coach/interview/start`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            projectId: selectedProject,
            difficulty,
            totalQuestions,
          }),
        },
      );

      const data: InterviewStartResponse = await response.json();

      if (!response.ok) {
        throw new Error(
          (data as any).message ||
            (data as any).error ||
            "Unable to start the interview.",
        );
      }

      if (!data.sessionId || !data.firstQuestion) {
        throw new Error(
          "Interview started, but the server did not return the first question.",
        );
      }

      const query = new URLSearchParams({
        question: data.firstQuestion,
        number: String(data.currentQuestionNumber),
        total: String(data.totalQuestions),
      });

      router.push(
        `/project-coach/interview/${data.sessionId}?${query.toString()}`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to start the interview.",
      );
    } finally {
      setStartingInterview(false);
    }
  }

  const selectedProjectDetails = projects.find(
    (project) => project.id === selectedProject,
  );

  return (
    <main className="min-h-screen bg-[#080b14] px-5 py-10 text-white md:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-10">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-purple-400">
            InterviewIQ / Project Coach
          </p>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-bold md:text-4xl">
              Project Interview Coach
            </h1>

            <button
              type="button"
              onClick={() => router.push("/")}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-gray-300 transition hover:border-purple-500/50 hover:bg-purple-500/10 hover:text-white"
            >
              <span>←</span>
              Back to Dashboard
            </button>
          </div>

          <p className="mt-3 max-w-2xl text-gray-400">
            Know your project. Explain your decisions. Defend your work.
            Practice answering interview questions based on the projects in your
            resume.
          </p>

          <button
            onClick={() => router.push("/project-coach/history")}
            className="mt-5 block text-sm font-medium text-purple-300 hover:text-purple-200"
          >
            View Interview History →
          </button>
        </div>

        {/* Messages */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-6 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-300">
            {success}
          </div>
        )}

        {/* Resume Upload */}
        <section className="mb-10 rounded-2xl border border-white/10 bg-[#111624] p-6 md:p-8">
          <div className="mb-5">
            <h2 className="text-xl font-semibold">Upload Your Resume</h2>

            <p className="mt-2 text-sm text-gray-400">
              Upload your PDF resume. InterviewIQ will identify your projects
              and extract their descriptions and technologies.
            </p>
          </div>

          <div className="rounded-xl border-2 border-dashed border-white/15 bg-[#0b1020] p-6 text-center">
            <div className="mb-4 text-4xl">📄</div>

            <label className="inline-flex cursor-pointer items-center rounded-lg bg-purple-600 px-5 py-3 text-sm font-semibold transition hover:bg-purple-500">
              Choose PDF Resume
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] || null);
                  setError("");
                  setSuccess("");
                }}
              />
            </label>

            <p className="mt-3 text-xs text-gray-500">
              PDF format only · Maximum size 10 MB
            </p>

            {selectedFile && (
              <div className="mt-5 rounded-lg bg-white/5 p-3 text-sm text-gray-300">
                Selected: {selectedFile.name}
              </div>
            )}

            <button
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || uploading}
              className="mt-5 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {uploading ? "Processing Resume..." : "Upload & Extract Projects"}
            </button>
          </div>
        </section>

        {/* Project List */}
        <section className="mb-10">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Your Extracted Projects</h2>

              <p className="mt-2 text-sm text-gray-400">
                Select a project you want to prepare for.
              </p>
            </div>

            <span className="rounded-full bg-purple-500/10 px-4 py-2 text-sm text-purple-300">
              {projects.length} Projects
            </span>
          </div>

          {loading ? (
            <div className="rounded-xl border border-white/10 bg-[#111624] p-8 text-center text-gray-400">
              Loading your projects...
            </div>
          ) : projects.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#111624] p-8 text-center">
              <div className="mb-3 text-4xl">📂</div>

              <h3 className="font-semibold">No projects found</h3>

              <p className="mt-2 text-sm text-gray-400">
                Upload your resume to extract your projects and begin
                project-specific interview preparation.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {projects.map((project) => {
                const isSelected = selectedProject === project.id;

                return (
                  <button
                    type="button"
                    key={project.id}
                    onClick={() => setSelectedProject(project.id)}
                    className={`rounded-2xl border p-6 text-left transition ${
                      isSelected
                        ? "border-purple-500 bg-purple-500/10"
                        : "border-white/10 bg-[#111624] hover:border-white/30"
                    }`}
                  >
                    <div className="mb-4 flex items-start justify-between gap-3">
                      <h3 className="text-lg font-semibold">
                        {project.projectName}
                      </h3>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs ${
                          isSelected
                            ? "bg-purple-500 text-white"
                            : "bg-white/10 text-gray-400"
                        }`}
                      >
                        {isSelected ? "Selected" : "Select"}
                      </span>
                    </div>

                    <p className="mb-5 line-clamp-3 text-sm leading-6 text-gray-400">
                      {project.description}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {project.technologies?.map((technology, index) => (
                        <span
                          key={`${technology}-${index}`}
                          className="rounded-md bg-white/5 px-3 py-1.5 text-xs text-purple-300"
                        >
                          {technology}
                        </span>
                      ))}
                    </div>

                    <p className="mt-5 text-xs text-gray-500">
                      Source: {project.sourceResumeName}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Interview Configuration */}
        {selectedProjectDetails && (
          <section className="rounded-2xl border border-purple-500/30 bg-[#111624] p-6 md:p-8">
            <h2 className="text-xl font-semibold">Interview Configuration</h2>

            <p className="mt-2 text-sm text-gray-400">
              Selected project:{" "}
              <span className="font-semibold text-purple-300">
                {selectedProjectDetails.projectName}
              </span>
            </p>

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Interview Difficulty
                </label>

                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  disabled={startingInterview}
                  className="w-full rounded-lg border border-white/10 bg-[#0b1020] px-4 py-3 text-sm text-white outline-none focus:border-purple-500"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-300">
                  Number of Questions
                </label>

                <select
                  value={totalQuestions}
                  onChange={(e) => setTotalQuestions(Number(e.target.value))}
                  disabled={startingInterview}
                  className="w-full rounded-lg border border-white/10 bg-[#0b1020] px-4 py-3 text-sm text-white outline-none focus:border-purple-500"
                >
                  <option value={5}>5 Questions · Quick Practice</option>
                  <option value={8}>8 Questions · Standard</option>
                  <option value={10}>10 Questions · Detailed Practice</option>
                </select>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-white/5 p-4">
              <p className="text-sm text-gray-300">
                Your interview will focus on your selected project's
                architecture, technology choices, implementation, challenges,
                and problem-solving decisions.
              </p>

              <p className="mt-2 text-xs text-gray-500">
                Difficulty: {difficulty} · Questions: {totalQuestions}
              </p>
            </div>

            {/* Start Interview Button */}
            <button
              type="button"
              onClick={handleStartInterview}
              disabled={startingInterview || !selectedProject}
              className="mt-7 w-full rounded-xl bg-purple-600 px-6 py-4 text-base font-semibold text-white transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50 md:w-auto"
            >
              {startingInterview
                ? "Preparing Your Interview..."
                : "Start Project Interview →"}
            </button>

            <p className="mt-3 text-xs text-gray-500">
              Your AI interviewer will generate questions based on your selected
              project, difficulty, and chosen question count.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
