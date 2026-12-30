
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getAuthHeaders } from "../../lib/auth";
import "../reports.css";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

type QuestionReport = {
  questionId: number;
  questionNumber: number;
  questionText: string;
  answerText: string | null;
  score: number | null;
  technicalAccuracy: number | null;
  completeness: number | null;
  reasoning: number | null;
  practicalApplication: number | null;
  feedback: string | null;
  strengths: string | null;
  improvements: string | null;
  referenceAnswer: string | null;
};

type InterviewReport = {
  sessionId: number;
  subject: string;
  difficulty: string;
  status: string;
  totalQuestions: number;
  answeredQuestions: number;
  overallScore: number | null;
  technicalAccuracy: number | null;
  completeness: number | null;
  reasoning: number | null;
  practicalApplication: number | null;
  questions: QuestionReport[];
};

type PageProps = {
  params: Promise<{
    sessionId: string;
  }>;
};

export default function InterviewReportPage({ params }: PageProps) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    params
      .then(({ sessionId }) => {
        if (active) setSessionId(sessionId);
      })
      .catch(() => {
        if (active) {
          setError("Unable to read the interview session ID.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [params]);

  useEffect(() => {
    if (!sessionId) return;

    let active = true;

    const loadReport = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(
          `${API_URL}/api/reports/${encodeURIComponent(sessionId)}`,
          {
            headers: {
              ...getAuthHeaders(),
            },
            cache: "no-store",
          }
        );

        if (!response.ok) {
          const message = await response.text();
          throw new Error(
            message || `Unable to load report (${response.status}).`
          );
        }

        const data: InterviewReport = await response.json();

        if (!active) return;

        setReport({
          ...data,
          questions: Array.isArray(data.questions) ? data.questions : [],
        });
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
          setReport(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadReport();

    return () => {
      active = false;
    };
  }, [sessionId]);

  if (loading) {
    return <main className="reports-page">Loading report...</main>;
  }

  if (error || !report) {
    return (
      <main className="reports-page">
        <p className="reports-error">
          {error || "Report not found."}
        </p>
        <Link href="/reports">Back to My Reports</Link>
      </main>
    );
  }

  const metrics = [
    ["Technical Accuracy", report.technicalAccuracy],
    ["Completeness", report.completeness],
    ["Reasoning", report.reasoning],
    ["Practical Application", report.practicalApplication],
  ] as const;

  return (
    <main className="reports-page">
      <header className="reports-header">
        <div>
          <p className="reports-eyebrow">INTERVIEW PERFORMANCE</p>
          <h1>{report.subject} Report</h1>
          <p>
            {report.difficulty} · {report.answeredQuestions} of{" "}
            {report.totalQuestions} questions answered
          </p>
        </div>

        <Link href="/reports" className="reports-back">
          All Reports
        </Link>
      </header>

      <section className="report-score-section">
        <div className="overall-score">
          <span>Overall Score</span>
          <strong>
            {report.answeredQuestions > 0 &&
            report.overallScore !== null
              ? `${report.overallScore}/100`
              : "Pending"}
          </strong>
          <p>Based on available question evaluations</p>
        </div>

        <div className="report-metrics">
          {metrics.map(([label, score]) => (
            <div className="metric-item" key={label}>
              <div className="metric-heading">
                <span>{label}</span>
                <strong>
                  {score !== null ? `${score}/100` : "Pending"}
                </strong>
              </div>

              <div className="metric-track">
                <div
                  className="metric-fill"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.max(0, score ?? 0)
                    )}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="question-reports">
        <h2>Question-wise Evaluation</h2>

        {report.questions.length === 0 ? (
          <p className="reports-error">
            No interview questions were saved for this session.
            Please check whether the LiveKit agent registered the
            questions with the backend.
          </p>
        ) : (
          report.questions.map((question) => (
            <article
              className="question-report-card"
              key={question.questionId}
            >
              <div className="question-report-heading">
                <h3>Question {question.questionNumber}</h3>
                <strong>
                  {question.score !== null
                    ? `${question.score}/100`
                    : "Not evaluated"}
                </strong>
              </div>

              <h4>{question.questionText}</h4>

              <div className="answer-section">
                <strong>Your Answer</strong>
                <p>{question.answerText || "No answer submitted."}</p>
              </div>

              <div className="answer-section">
                <strong>AI Feedback</strong>
                <p>{question.feedback || "Evaluation pending."}</p>
              </div>

              {question.strengths && (
                <div className="answer-section">
                  <strong>Strengths</strong>
                  <p>{question.strengths}</p>
                </div>
              )}

              {question.improvements && (
                <div className="answer-section">
                  <strong>Areas to Improve</strong>
                  <p>{question.improvements}</p>
                </div>
              )}

              {question.referenceAnswer && (
                <div className="answer-section">
                  <strong>Reference Answer</strong>
                  <p>{question.referenceAnswer}</p>
                </div>
              )}
            </article>
          ))
        )}
      </section>
    </main>
  );
}
