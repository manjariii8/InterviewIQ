"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { getAuthHeaders, clearAuth } from "../../lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

type Question = {
  id: number;
  questionNumber: number;
  questionText: string;
  answerText: string | null;

  score: number | null;
  technicalAccuracy: number | null;
  completeness: number | null;
  reasoning: number | null;
  practicalApplication: number | null;

  evidence: string | null;
  feedback: string | null;
  strengths: string | null;
  improvements: string | null;
  referenceAnswer: string | null;
};

type Interview = {
  id: number;
  subject: string;
  difficulty: string;
  status: string;
  totalQuestions: number;
  currentQuestionNumber: number;
  questions: Question[];
};

type InterviewClientProps = {
  interviewId: string;
};

export default function InterviewClient({ interviewId }: InterviewClientProps) {
  const router = useRouter();

  const [interview, setInterview] = useState<Interview | null>(null);
  const [answer, setAnswer] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [evaluation, setEvaluation] = useState<Question | null>(null);

  const loadInterview = useCallback(async () => {
    try {
      const response = await fetch(`${API_URL}/api/interviews/${interviewId}`, {
        headers: getAuthHeaders(),
      });

      if (response.status === 401) {
        clearAuth();
        router.replace("/login");
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load interview");
      }

      const data: Interview = await response.json();
      setInterview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [interviewId, router]);

  useEffect(() => {
    loadInterview();
  }, [loadInterview]);

  const currentQuestion = interview?.questions.find(
    (question) => question.answerText === null,
  );

  async function submitAnswer() {
    if (!answer.trim()) {
      setError("Please enter your answer first.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/interviews/${interviewId}/answer`,
        {
          method: "POST",
          headers: getAuthHeaders(),
          body: JSON.stringify({
            answer,
          }),
        },
      );

      if (response.status === 401) {
        clearAuth();
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || "Unable to evaluate answer",
        );
      }

      setEvaluation(data.evaluatedQuestion);
      setAnswer("");

      await loadInterview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        Loading interview...
      </main>
    );
  }

  if (!interview) {
    return (
      <main className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p>{error || "Interview not found"}</p>
        <button
          onClick={() => router.push("/")}
          className="rounded-lg bg-blue-600 px-5 py-2 text-white"
        >
          Back to Dashboard
        </button>
      </main>
    );
  }

  const answeredQuestions = interview.questions.filter(
    (question) => question.answerText !== null,
  );

  const averageScore = answeredQuestions.length
    ? (
        answeredQuestions.reduce(
          (sum, question) => sum + (question.score ?? 0),
          0,
        ) / answeredQuestions.length
      ).toFixed(1)
    : "0.0";

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}

        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-600">INTERVIEWIQ</p>

            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              AI Technical Interview
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              {interview.subject} · {interview.difficulty}
            </p>
          </div>

          <button
            onClick={() => router.push("/")}
            className="rounded-lg border border-slate-300 bg-black px-4 py-2 text-sm"
          >
            Dashboard
          </button>
        </div>

        {/* Progress */}

        <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex justify-between text-sm">
            <span className="font-medium text-slate-700">
              Interview Progress
            </span>

            <span className="text-slate-500">
              {answeredQuestions.length}/{interview.totalQuestions} completed
            </span>
          </div>

          <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{
                width: `${
                  (answeredQuestions.length / interview.totalQuestions) * 100
                }%`,
              }}
            />
          </div>
        </section>

        {/* Error */}

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Current Question */}

        {currentQuestion && interview.status !== "COMPLETED" && (
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                Question {currentQuestion.questionNumber}
              </span>

              <span className="text-xs text-slate-500">AI Interviewer</span>
            </div>

            <h2 className="mt-6 text-xl font-semibold leading-relaxed text-slate-900">
              {currentQuestion.questionText}
            </h2>

            <div className="mt-7">
              <label className="mb-2 block text-sm font-semibold text-slate-700">
                Your Answer
              </label>

              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                rows={7}
                maxLength={10000}
                placeholder="Explain your answer in your own words..."
                className="w-full rounded-xl border border-slate-300 bg-white p-4 text-sm text-slate-900 caret-blue-600 placeholder:text-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-right text-xs text-slate-400">
                {answer.length}/10000 characters
              </p>
            </div>

            <button
              onClick={submitAnswer}
              disabled={submitting || !answer.trim()}
              className="mt-4 w-full rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Evaluating Your Answer..." : "Submit Answer"}
            </button>
          </section>
        )}

        {/* Latest Evaluation */}

        {evaluation && (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-bold text-slate-900">
              Detailed AI Evaluation
            </h2>

            <div className="mt-5 rounded-xl bg-blue-50 p-5">
              <p className="text-sm text-blue-700">Overall Technical Score</p>

              <p className="mt-1 text-4xl font-bold text-blue-800">
                {evaluation.score}/10
              </p>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {[
                {
                  label: "Technical Accuracy",
                  score: evaluation.technicalAccuracy,
                },
                {
                  label: "Completeness",
                  score: evaluation.completeness,
                },
                {
                  label: "Logical Reasoning",
                  score: evaluation.reasoning,
                },
                {
                  label: "Practical Application",
                  score: evaluation.practicalApplication,
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex justify-between gap-2">
                    <span className="text-sm font-medium text-slate-700">
                      {item.label}
                    </span>

                    <span className="font-bold text-blue-700">
                      {item.score ?? 0}/10
                    </span>
                  </div>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{
                        width: `${(item.score ?? 0) * 10}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 space-y-5">
              <div>
                <h3 className="font-semibold text-slate-900">
                  Evidence from Your Answer
                </h3>

                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                  {evaluation.evidence}
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900">
                  Overall Feedback
                </h3>

                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                  {evaluation.feedback}
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-green-700">Your Strengths</h3>

                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                  {evaluation.strengths}
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-orange-700">
                  Areas to Improve
                </h3>

                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                  {evaluation.improvements}
                </p>
              </div>

              <div>
                <h3 className="font-semibold text-slate-900">
                  Ideal Reference Answer
                </h3>

                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                  {evaluation.referenceAnswer}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Completed Interview */}

        {interview.status === "COMPLETED" && (
          <section className="mt-6 rounded-xl border border-green-200 bg-white p-6">
            <h2 className="text-2xl font-bold text-green-700">
              Interview Completed!
            </h2>

            <p className="mt-2 text-sm text-slate-600">
              You have completed all {interview.totalQuestions} questions.
            </p>

            <div className="mt-5 rounded-xl bg-slate-50 p-5">
              <p className="text-sm text-slate-500">Average Technical Score</p>

              <p className="mt-2 text-4xl font-bold text-slate-900">
                {averageScore}/10
              </p>
            </div>

            <button
              onClick={() => router.push("/")}
              className="mt-5 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white"
            >
              Return to Dashboard
            </button>
          </section>
        )}

        {/* Previous Answers */}

        {answeredQuestions.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 text-lg font-bold text-slate-900">
              Previous Questions
            </h2>

            <div className="space-y-3">
              {answeredQuestions.map((question) => (
                <div
                  key={question.id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex justify-between gap-3">
                    <h3 className="font-semibold text-slate-800">
                      Q{question.questionNumber}. {question.questionText}
                    </h3>

                    <span className="shrink-0 font-bold text-blue-700">
                      {question.score}/10
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-slate-500">
                    {question.feedback}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
