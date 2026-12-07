
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getAuthHeaders } from "../lib/auth";
import "./reports.css";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

type Interview = {
  id: number;
  subject: string;
  difficulty: string;
  status: string;
  createdAt: string;
};

type ProgressPoint = {
  date: string;
  score: number;
};

type Analytics = {
  totalInterviews: number;
  completedInterviews: number;
  totalExplainTechSessions: number;
  averageTechnicalScore: number;
  averageCommunicationScore: number;

  technicalBreakdown: {
    technicalAccuracy: number;
    completeness: number;
    reasoning: number;
    practicalApplication: number;
  };

  communicationBreakdown: {
    clarity: number;
    sentenceStructure: number;
    organization: number;
    professionalExpression: number;
  };

  subjectPerformance: {
    subject: string;
    averageScore: number;
    answeredQuestions: number;
  }[];

  technicalProgress: ProgressPoint[];
  communicationProgress: ProgressPoint[];
};

function formatDate(value?: string) {
  if (!value) return "Date unavailable";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function ScoreBar({
  label,
  score,
}: {
  label: string;
  score: number;
}) {
  const safeScore = Math.max(0, Math.min(100, score || 0));

  return (
    <div className="analytics-skill">
      <div className="analytics-skill-heading">
        <span>{label}</span>
        <strong>{safeScore.toFixed(1)}%</strong>
      </div>

      <div className="analytics-track">
        <div
          className="analytics-fill"
          style={{ width: `${safeScore}%` }}
        />
      </div>
    </div>
  );
}

function ProgressChart({
  title,
  points,
}: {
  title: string;
  points: ProgressPoint[];
}) {
  return (
    <section className="analytics-panel">
      <h2>{title}</h2>

      {points.length === 0 ? (
        <p className="analytics-muted">
          Complete more sessions to see your progress.
        </p>
      ) : (
        <div className="analytics-chart">
          {points.map((point, index) => {
            const score = Math.max(
              0,
              Math.min(100, point.score || 0)
            );

            return (
              <div
                className="analytics-chart-item"
                key={`${point.date}-${index}`}
              >
                <div className="analytics-chart-value">
                  {score.toFixed(0)}%
                </div>

                <div className="analytics-chart-track">
                  <div
                    className="analytics-chart-bar"
                    style={{ height: `${Math.max(score, 2)}%` }}
                  />
                </div>

                <span>{formatDate(point.date)}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default function ReportsPage() {
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadReports = async () => {
      try {
        const headers = {
          ...getAuthHeaders(),
        };

        const [interviewResponse, analyticsResponse] =
          await Promise.all([
            fetch(`${API_URL}/api/interviews`, { headers }),
            fetch(`${API_URL}/api/reports/analytics`, { headers }),
          ]);

        if (!interviewResponse.ok) {
          throw new Error("Unable to load your interview history.");
        }

        if (!analyticsResponse.ok) {
          throw new Error("Unable to load your performance analytics.");
        }

        const interviewData: Interview[] =
          await interviewResponse.json();

        const analyticsData: Analytics =
          await analyticsResponse.json();

        if (active) {
          setInterviews(interviewData);
          setAnalytics(analyticsData);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Something went wrong."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadReports();

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="reports-page">
      <header className="reports-header">
        <div>
          <p className="reports-eyebrow">YOUR PERFORMANCE</p>
          <h1>My Reports & Analytics</h1>
          <p>
            Understand your technical performance and track
            your communication improvement.
          </p>
        </div>

        <Link href="/" className="reports-back">
          Back to Dashboard
        </Link>
      </header>

      {loading && (
        <div className="reports-message">
          Loading your performance analytics...
        </div>
      )}

      {error && (
        <div className="reports-error">
          {error}
        </div>
      )}

      {!loading && !error && analytics && (
        <>
          <section className="analytics-summary">
            <article className="analytics-card">
              <span>Mock Interviews</span>
              <strong>{analytics.totalInterviews}</strong>
              <small>
                {analytics.completedInterviews} completed
              </small>
            </article>

            <article className="analytics-card">
              <span>ExplainTech Sessions</span>
              <strong>{analytics.totalExplainTechSessions}</strong>
              <small>Completed practice sessions</small>
            </article>

            <article className="analytics-card">
              <span>Technical Average</span>
              <strong>
                {analytics.averageTechnicalScore.toFixed(1)}%
              </strong>
              <small>Based on evaluated answers</small>
            </article>

            <article className="analytics-card">
              <span>Communication Average</span>
              <strong>
                {analytics.averageCommunicationScore.toFixed(1)}%
              </strong>
              <small>Based on completed ExplainTech sessions</small>
            </article>
          </section>

          <section className="analytics-section">
            <div className="analytics-section-heading">
              <p className="reports-eyebrow">MODULE 1</p>
              <h2>Technical Interview Performance</h2>
              <p>
                Understand how you perform across different
                technical evaluation dimensions.
              </p>
            </div>

            <div className="analytics-panel">
              <ScoreBar
                label="Technical Accuracy"
                score={analytics.technicalBreakdown.technicalAccuracy}
              />

              <ScoreBar
                label="Completeness"
                score={analytics.technicalBreakdown.completeness}
              />

              <ScoreBar
                label="Reasoning"
                score={analytics.technicalBreakdown.reasoning}
              />

              <ScoreBar
                label="Practical Application"
                score={analytics.technicalBreakdown.practicalApplication}
              />
            </div>

            <div className="analytics-panel">
              <h2>Subject-wise Performance</h2>

              {analytics.subjectPerformance.length === 0 ? (
                <p className="analytics-muted">
                  Complete evaluated interviews to see subject-wise
                  performance.
                </p>
              ) : (
                analytics.subjectPerformance.map((item) => (
                  <div
                    className="analytics-subject"
                    key={item.subject}
                  >
                    <div>
                      <strong>{item.subject}</strong>
                      <span>
                        {item.answeredQuestions} evaluated answers
                      </span>
                    </div>

                    <strong>
                      {item.averageScore.toFixed(1)}%
                    </strong>
                  </div>
                ))
              )}
            </div>

            <ProgressChart
              title="Technical Performance History"
              points={analytics.technicalProgress}
            />
          </section>

          <section className="analytics-section">
            <div className="analytics-section-heading">
              <p className="reports-eyebrow">MODULE 2</p>
              <h2>Communication Progress</h2>
              <p>
                Track how effectively you explain technical
                concepts during ExplainTech practice.
              </p>
            </div>

            <div className="analytics-panel">
              <ScoreBar
                label="Clarity"
                score={analytics.communicationBreakdown.clarity}
              />

              <ScoreBar
                label="Sentence Structure"
                score={analytics.communicationBreakdown.sentenceStructure}
              />

              <ScoreBar
                label="Organization"
                score={analytics.communicationBreakdown.organization}
              />

              <ScoreBar
                label="Professional Expression"
                score={analytics.communicationBreakdown.professionalExpression}
              />
            </div>

            <ProgressChart
              title="Communication Improvement History"
              points={analytics.communicationProgress}
            />
          </section>
        </>
      )}

      {!loading && !error && (
        <section className="reports-history">
          <div className="analytics-section-heading">
            <p className="reports-eyebrow">YOUR HISTORY</p>
            <h2>Technical Interview Reports</h2>
            <p>
              Revisit your previous interviews and review
              question-wise feedback.
            </p>
          </div>

          {interviews.length === 0 ? (
            <div className="reports-empty">
              <h2>No interviews yet</h2>
              <p>
                Complete your first technical interview to see
                your report here.
              </p>
              <Link href="/" className="reports-primary">
                Start an Interview
              </Link>
            </div>
          ) : (
            <section className="reports-grid">
              {interviews.map((interview) => (
                <article
                  className="report-card"
                  key={interview.id}
                >
                  <div className="report-card-top">
                    <span className="report-subject">
                      {interview.subject}
                    </span>

                    <span className="report-status">
                      {interview.status}
                    </span>
                  </div>

                  <h2>{interview.subject} Interview</h2>

                  <p className="report-difficulty">
                    Difficulty: {interview.difficulty}
                  </p>

                  <p className="report-date">
                    {formatDate(interview.createdAt)}
                  </p>

                  <Link
                    href={`/reports/${interview.id}`}
                    className="report-open"
                  >
                    View Report →
                  </Link>
                </article>
              ))}
            </section>
          )}
        </section>
      )}
    </main>
  );
}
