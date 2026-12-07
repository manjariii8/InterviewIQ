
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAuthHeaders } from "../../lib/auth";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

interface InterviewHistory {
  sessionId: number;
  projectName: string;
  difficulty: string;
  status: string;
  overallScore: number | null;
  createdAt: string;
  completedAt: string | null;
}

export default function ProjectInterviewHistoryPage() {
  const router = useRouter();

  const [history, setHistory] = useState<InterviewHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadHistory() {
      try {
        const response = await fetch(
          `${API_URL}/api/project-coach/interview/history`,
          {
            method: "GET",
            headers: getAuthHeaders(),
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load interview history."
          );
        }

        if (!Array.isArray(data)) {
          throw new Error("Invalid interview history response.");
        }

        const normalizedHistory: InterviewHistory[] = data.map(
          (item: any) => ({
            sessionId: Number(item.sessionId ?? item.id),
            projectName: item.projectName ?? item.project ?? "Unknown Project",
            difficulty: item.difficulty ?? "Intermediate",
            status: item.status ?? "UNKNOWN",
            overallScore: item.overallScore ?? item.score ?? null,
            createdAt: item.createdAt,
            completedAt: item.completedAt ?? null,
          })
        );

        setHistory(normalizedHistory);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong."
        );
      } finally {
        setLoading(false);
      }
    }

    loadHistory();
  }, []);

  function formatDate(date: string | null) {
    if (!date) return "Not available";

    return new Date(date).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }

  function openReport(sessionId: number) {
    if (!Number.isFinite(sessionId) || sessionId <= 0) {
      setError("Invalid interview session ID. Please refresh your history.");
      return;
    }

    router.push(`/project-coach/report/${sessionId}`);
  }

  return (
    <main className="min-h-screen bg-[#080d19] px-5 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <button
          onClick={() => router.push("/project-coach")}
          className="mb-8 text-sm text-gray-400 hover:text-white"
        >
          ← Back to Project Coach
        </button>

        <div className="mb-8">
          <p className="text-sm font-medium text-indigo-400">
            INTERVIEWIQ / PROJECT INTERVIEW COACH
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            Interview History
          </h1>

          <p className="mt-2 text-gray-400">
            Review your previous project interviews and track your progress.
          </p>
        </div>

        {loading ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-8 text-center text-gray-400">
            Loading your interview history...
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-5 text-sm text-red-300">
            {error}
          </div>
        ) : history.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-10 text-center">
            <h2 className="text-xl font-semibold">
              No interviews yet
            </h2>

            <p className="mt-3 text-sm text-gray-400">
              Your completed and ongoing project interviews will appear here.
            </p>

            <button
              onClick={() => router.push("/project-coach")}
              className="mt-6 rounded-lg bg-indigo-600 px-6 py-3 font-medium hover:bg-indigo-500"
            >
              Start Your First Interview
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {history.map((item) => (
              <div
                key={item.sessionId}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-6 transition hover:border-indigo-500/40"
              >
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold">
                      {item.projectName}
                    </h2>

                    <div className="mt-3 flex flex-wrap gap-3 text-sm text-gray-400">
                      <span>Difficulty: {item.difficulty}</span>
                      <span>•</span>
                      <span>Started: {formatDate(item.createdAt)}</span>
                    </div>

                    {item.completedAt && (
                      <p className="mt-2 text-xs text-gray-500">
                        Completed: {formatDate(item.completedAt)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-center">
                      <p className="text-xs text-gray-500">Score</p>
                      <p className="mt-1 text-2xl font-bold text-indigo-300">
                        {item.overallScore ?? "—"}
                      </p>
                    </div>

                    <div className="text-right">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          item.status === "COMPLETED"
                            ? "bg-green-500/10 text-green-300"
                            : "bg-yellow-500/10 text-yellow-300"
                        }`}
                      >
                        {item.status}
                      </span>

                      {item.status === "COMPLETED" && (
                        <button
                          onClick={() => openReport(item.sessionId)}
                          className="mt-3 block text-sm font-medium text-indigo-300 hover:text-indigo-200"
                        >
                          View Report →
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
