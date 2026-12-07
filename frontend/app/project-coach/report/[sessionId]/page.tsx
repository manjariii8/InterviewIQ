"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { getAuthHeaders } from "../../../lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

interface InterviewReport {
  sessionId: number;
  projectName: string;
  difficulty: string;
  status: string;
  overallScore: number | null;
  technicalUnderstanding: number | null;
  architectureKnowledge: number | null;
  technologyDecisions: number | null;
  problemSolving: number | null;
  communication: number | null;
  feedback: string;
  strengths: string[];
  improvements: string[];
  createdAt: string;
  completedAt: string | null;
  questionDetails: QuestionDetail[];
}
interface QuestionDetail {
  questionNumber: number;
  question: string;
  answer: string;
  score: number | null;
  feedback: string;
}

function ProjectInterviewReportContent() {
  const router = useRouter();
  const params = useParams<{ sessionId: string }>();

  const sessionId = params?.sessionId;

  const [report, setReport] = useState<InterviewReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    if (!sessionId) {
      setError("Interview session ID is missing.");
      setLoading(false);
      return;
    }

    if (!/^\d+$/.test(sessionId)) {
      setError("Invalid interview session ID.");
      setLoading(false);
      return;
    }

    async function fetchReport() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_URL}/api/project-coach/interview/${encodeURIComponent(sessionId)}/report`,
          {
            method: "GET",
            headers: getAuthHeaders(),
          },
        );

        if (!response.ok) {
          const result = await response.json().catch(() => null);

          throw new Error(
            result?.message ||
              result?.error ||
              `Failed to load report (${response.status})`,
          );
        }

        const data: InterviewReport = await response.json();

        if (!cancelled) {
          setReport(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load interview report.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchReport();

    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d19] text-white">
        <p className="text-gray-400">Loading your interview report...</p>
      </main>
    );
  }

  if (error || !report) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080d19] px-5 text-white">
        <div className="max-w-md text-center">
          <div className="mb-4 text-5xl">📊</div>

          <h1 className="text-2xl font-bold">Report unavailable</h1>

          <p className="mt-3 text-sm leading-6 text-red-300">
            {error || "No report was found for this interview."}
          </p>

          <button
            onClick={() => router.push("/project-coach/history")}
            className="mt-6 rounded-lg bg-indigo-600 px-5 py-3 font-medium transition hover:bg-indigo-500"
          >
            Back to Interview History
          </button>

          <button
            onClick={() => router.push("/project-coach")}
            className="ml-3 mt-6 rounded-lg border border-white/15 px-5 py-3 font-medium transition hover:bg-white/5"
          >
            Project Coach
          </button>
        </div>
      </main>
    );
  }

  const scoreItems = [
    {
      label: "Technical Understanding",
      score: report.technicalUnderstanding,
    },
    {
      label: "Architecture Knowledge",
      score: report.architectureKnowledge,
    },
    {
      label: "Technology Decisions",
      score: report.technologyDecisions,
    },
    {
      label: "Problem Solving",
      score: report.problemSolving,
    },
    {
      label: "Communication",
      score: report.communication,
    },
  ];

  return (
    <main className="min-h-screen bg-[#080d19] px-5 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        {/* Navigation */}
        <button
          onClick={() => router.push("/project-coach")}
          className="mb-8 text-sm text-gray-400 transition hover:text-white"
        >
          ← Back to Project Coach
        </button>

        {/* Header */}
        <div className="mb-8">
          <p className="text-sm font-medium text-indigo-400">
            INTERVIEWIQ / PROJECT INTERVIEW COACH
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            Interview Performance Report
          </h1>

          <p className="mt-2 text-gray-400">
            Review your performance and identify where you can improve.
          </p>
        </div>

        {/* Project Summary */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-7">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-gray-400">Project</p>

              <h2 className="mt-1 text-2xl font-semibold">
                {report.projectName}
              </h2>

              <p className="mt-3 text-sm text-gray-400">
                Difficulty: {report.difficulty}
              </p>

              <p className="mt-1 text-sm text-gray-400">
                Status: {report.status}
              </p>

              <p className="mt-1 text-xs text-gray-500">
                Session ID: {report.sessionId}
              </p>
            </div>

            <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/10 px-8 py-5 text-center">
              <p className="text-sm text-gray-400">Overall Score</p>

              <p className="mt-1 text-5xl font-bold text-indigo-300">
                {report.overallScore ?? "—"}
              </p>

              <p className="mt-1 text-xs text-gray-500">Out of 100</p>
            </div>
          </div>
        </section>

        {/* Performance Breakdown */}
        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-7">
          <h2 className="text-xl font-semibold">Performance Breakdown</h2>

          <div className="mt-6 space-y-6">
            {scoreItems.map((item) => {
              const score = item.score ?? 0;

              return (
                <div key={item.label}>
                  <div className="mb-2 flex justify-between gap-4 text-sm">
                    <span className="text-gray-300">{item.label}</span>

                    <span className="font-semibold text-indigo-300">
                      {item.score ?? "—"}/100
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, score))}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Question-wise Analysis */}
        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Question-wise Analysis</h2>

              <p className="mt-2 text-sm text-gray-400">
                Review every question, your answer and the AI evaluation.
              </p>
            </div>

            <span className="rounded-full bg-indigo-500/10 px-4 py-2 text-sm text-indigo-300">
              {report.questionDetails?.length ?? 0} Questions
            </span>
          </div>

          <div className="mt-6 space-y-5">
            {report.questionDetails?.length ? (
              report.questionDetails.map((item) => (
                <details
                  key={item.questionNumber}
                  className="group rounded-xl border border-white/10 bg-[#0b1020] p-5"
                >
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4">
                    <div className="flex-1">
                      <p className="text-xs font-medium uppercase tracking-wider text-indigo-400">
                        Question {item.questionNumber}
                      </p>

                      <h3 className="mt-2 font-semibold leading-7 text-white">
                        {item.question}
                      </h3>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded-lg px-4 py-2 text-sm font-bold ${
                          item.score === null
                            ? "bg-gray-500/10 text-gray-400"
                            : item.score >= 75
                              ? "bg-green-500/10 text-green-300"
                              : item.score >= 50
                                ? "bg-yellow-500/10 text-yellow-300"
                                : "bg-red-500/10 text-red-300"
                        }`}
                      >
                        {item.score ?? "—"}/100
                      </span>

                      <span className="text-gray-400 transition-transform group-open:rotate-180">
                        ▼
                      </span>
                    </div>
                  </summary>

                  <div className="mt-5 space-y-5 border-t border-white/10 pt-5">
                    {/* Candidate Answer */}
                    <div>
                      <h4 className="text-sm font-semibold text-indigo-300">
                        Your Answer
                      </h4>

                      <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-gray-300">
                        {item.answer || "No answer recorded."}
                      </p>
                    </div>

                    {/* AI Feedback */}
                    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-4">
                      <h4 className="text-sm font-semibold text-purple-300">
                        AI Feedback
                      </h4>

                      <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-gray-300">
                        {item.feedback || "No individual feedback available."}
                      </p>
                    </div>

                    {/* Score */}
                    {item.score !== null && (
                      <div>
                        <div className="mb-2 flex justify-between text-xs">
                          <span className="text-gray-400">
                            Answer Performance
                          </span>

                          <span className="text-indigo-300">
                            {item.score}/100
                          </span>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{
                              width: `${Math.min(100, Math.max(0, item.score))}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </details>
              ))
            ) : (
              <div className="rounded-xl bg-white/[0.03] p-6 text-center">
                <p className="text-sm text-gray-400">
                  No question-wise details were found for this interview.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* AI Feedback */}
        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-7">
          <h2 className="text-xl font-semibold">AI Overall Feedback</h2>

          <p className="mt-4 whitespace-pre-wrap text-sm leading-8 text-gray-300">
            {report.feedback || "No additional feedback available."}
          </p>
        </section>

        {/* Strengths and Improvements */}
        <div className="mt-7 grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-green-500/20 bg-green-500/[0.05] p-7">
            <h2 className="text-xl font-semibold text-green-300">
              Your Strengths
            </h2>

            {report.strengths?.length ? (
              <ul className="mt-5 space-y-3">
                {report.strengths.map((item, index) => (
                  <li
                    key={index}
                    className="flex gap-3 text-sm leading-6 text-gray-300"
                  >
                    <span className="text-green-400">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-gray-400">
                No strengths recorded.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-orange-500/20 bg-orange-500/[0.05] p-7">
            <h2 className="text-xl font-semibold text-orange-300">
              Areas to Improve
            </h2>

            {report.improvements?.length ? (
              <ul className="mt-5 space-y-3">
                {report.improvements.map((item, index) => (
                  <li
                    key={index}
                    className="flex gap-3 text-sm leading-6 text-gray-300"
                  >
                    <span className="text-orange-400">→</span>
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-gray-400">
                No improvement areas recorded.
              </p>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <div className="mt-8 flex flex-wrap gap-4">
          <button
            onClick={() => router.push("/project-coach")}
            className="rounded-lg bg-indigo-600 px-6 py-3 font-medium transition hover:bg-indigo-500"
          >
            Practice Another Project
          </button>

          <button
            onClick={() => router.push("/project-coach/history")}
            className="rounded-lg border border-white/15 px-6 py-3 font-medium transition hover:bg-white/5"
          >
            View Interview History
          </button>
        </div>
      </div>
    </main>
  );
}

export default function ProjectInterviewReportClient() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#080d19] text-white">
          <p className="text-gray-400">Loading your interview report...</p>
        </main>
      }
    >
      <ProjectInterviewReportContent />
    </Suspense>
  );
}
