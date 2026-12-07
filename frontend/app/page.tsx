"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getToken, getAuthHeaders, clearAuth } from "./lib/auth";
import Link from "next/link";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

type User = {
  id?: number;
  name: string;
  email: string;
};

type InterviewSession = {
  id: number;
  subject: string;
  difficulty: string;
  status: string;
  createdAt: string;
  questionCount?: number;
  durationMinutes?: number;
};

export default function Home() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<InterviewSession[]>([]);

  const [subject, setSubject] = useState("Java");
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [questionCount, setQuestionCount] = useState(5);
  const [durationMinutes, setDurationMinutes] = useState(30);

  const [checkingAuth, setCheckingAuth] = useState(true);
  const [creating, setCreating] = useState(false);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Load interview sessions
  async function loadSessions() {
    try {
      const response = await fetch(`${API_URL}/api/interviews`, {
        method: "GET",
        headers: getAuthHeaders(),
      });

      if (response.status === 401) {
        clearAuth();
        localStorage.removeItem("interviewiq_user");
        router.replace("/login");
        return false;
      }

      if (!response.ok) {
        throw new Error("Unable to load interview sessions.");
      }

      const data = await response.json();
      setSessions(data);

      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load interview sessions.",
      );
      return false;
    }
  }

  // Check authentication when dashboard loads
  useEffect(() => {
    let active = true;

    async function initializeDashboard() {
      try {
        const authToken = getToken();

        if (!authToken) {
          router.replace("/login");
          return;
        }

        const storedUser = localStorage.getItem("interviewiq_user");

        let currentUser: User = {
          name: "Student",
          email: "",
        };

        if (storedUser) {
          try {
            const parsedUser = JSON.parse(storedUser);

            currentUser = {
              id: parsedUser.id,
              name: parsedUser.name || "Student",
              email: parsedUser.email || "",
            };
          } catch {
            localStorage.removeItem("interviewiq_user");
          }
        }

        if (active) {
          setUser(currentUser);
        }

        const success = await loadSessions();

        if (!success && active) {
          // The session loading function already handles 401.
          // Other errors are displayed on the dashboard.
        }
      } finally {
        if (active) {
          setCheckingAuth(false);
        }
      }
    }

    initializeDashboard();

    return () => {
      active = false;
    };
  }, [router]);

  // Logout
  function handleLogout() {
    clearAuth();
    localStorage.removeItem("interviewiq_user");

    setUser(null);
    setSessions([]);

    router.replace("/login");
  }

  // Create new interview
  async function createInterview() {
    setCreating(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/api/interviews/start`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          subject,
          difficulty,
          questionCount,
          durationMinutes,
        }),
      });

      if (response.status === 401) {
        clearAuth();
        localStorage.removeItem("interviewiq_user");
        router.replace("/login");
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || data.message || "Unable to start AI interview.",
        );
      }

      if (!data.id) {
        throw new Error(
          "Interview was created, but the server did not return an interview ID.",
        );
      }

      router.push(`/interview-room?sessionId=${data.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setCreating(false);
    }
  }

  // Authentication loading screen
  if (checkingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090f] text-white">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-indigo-500/20 border-t-violet-400" />
          <p className="mt-5 text-sm text-slate-400">
            Preparing your InterviewIQ workspace...
          </p>
        </div>
      </main>
    );
  }

  // Do not render the dashboard without a user
  if (!user) {
    return null;
  }

  return (
    <main className="min-h-screen bg-[#09090f] text-white">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#09090f]/90 px-5 py-5 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          {/* Branding */}
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
                InterviewIQ
              </span>
            </h1>

            <p className="text-xs text-slate-500">
              Understand. Explain. Improve. Succeed.
            </p>
          </div>

          {/* Navigation and User */}
          <div className="flex items-center gap-5">
            <Link
              href="/reports"
              className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-4 py-2 text-sm font-semibold text-indigo-300 transition hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-white"
            >
              My Reports
            </Link>

            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-white">{user.name}</p>
              <p className="text-xs text-slate-500">InterviewIQ Member</p>
            </div>

            <button
              onClick={handleLogout}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-red-400/40 hover:bg-red-500/10 hover:text-red-300"
            >
              Logout
            </button>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 py-12">
        {/* Welcome section */}
        <section className="mb-12">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            Your AI Interview Workspace
          </div>

          <h2 className="text-4xl font-extrabold leading-tight tracking-tight md:text-5xl">
            Welcome back,{" "}
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
              {user.name}
            </span>
          </h2>

          <p className="mt-5 max-w-2xl leading-7 text-slate-400">
            Practice technical interviews, improve your explanations, and build
            confidence in communicating your knowledge. Your journey towards
            better interview performance starts here.
          </p>
        </section>

        {/* Dashboard messages */}
        {error && (
          <div className="mb-6 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-6 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
            {message}
          </div>
        )}

        {/* Main Workspace */}
        <section className="grid gap-6 lg:grid-cols-3">
          {/* AI Technical Interview */}
          <div className="lg:col-span-2 rounded-3xl border border-indigo-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-7 shadow-2xl shadow-indigo-950/20">
            <div className="mb-7 flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-indigo-400/20 bg-indigo-500/10 text-indigo-300">
                <span className="text-lg font-bold">01</span>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-300">
                  Technical Interview
                </p>

                <h3 className="mt-2 text-2xl font-bold text-white">
                  AI Interview Practice
                </h3>

                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                  Simulate a technical interview with an AI interviewer.
                  Configure your subject, difficulty and session duration to
                  begin a structured interview session.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              {/* Subject */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  Technical subject
                </label>

                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0e0e19] px-4 py-3 text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option>Java</option>
                  <option>Data Structures and Algorithms</option>
                  <option>DBMS</option>
                  <option>Operating Systems</option>
                  <option>Computer Networks</option>
                  <option>Object-Oriented Programming</option>
                  <option>Software Engineering</option>
                </select>
              </div>

              {/* Difficulty */}
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  Difficulty
                </label>

                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0e0e19] px-4 py-3 text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>

              {/* Question Count */}
              <div>
                <label
                  htmlFor="questionCount"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Number of main questions
                </label>

                <select
                  id="questionCount"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[#0e0e19] px-4 py-3 text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value={5}>5 Questions</option>
                  <option value={10}>10 Questions</option>
                  <option value={15}>15 Questions</option>
                </select>
              </div>

              {/* Duration */}
              <div>
                <label
                  htmlFor="durationMinutes"
                  className="mb-2 block text-sm font-medium text-slate-300"
                >
                  Interview duration
                </label>

                <select
                  id="durationMinutes"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[#0e0e19] px-4 py-3 text-white outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value={15}>15 Minutes</option>
                  <option value={30}>30 Minutes</option>
                  <option value={45}>45 Minutes</option>
                  <option value={60}>60 Minutes</option>
                </select>
              </div>
            </div>

            {/* Interview Details */}
            <div className="mt-6 flex flex-wrap gap-3">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400">
                <span className="text-indigo-300">AI</span> Adaptive Interview
              </div>

              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400">
                <span className="text-indigo-300">Voice</span> Interactive
                Session
              </div>

              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400">
                <span className="text-indigo-300">Report</span> Performance
                Analysis
              </div>
            </div>

            {/* Start Interview */}
            <button
              type="button"
              onClick={createInterview}
              disabled={creating}
              className="group mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Preparing Interview...
                </>
              ) : (
                <>
                  Start AI Interview
                  <span className="transition group-hover:translate-x-1">
                    →
                  </span>
                </>
              )}
            </button>
          </div>

          {/* ExplainTech */}
          <div className="relative flex flex-col overflow-hidden rounded-3xl border border-violet-400/20 bg-gradient-to-br from-[#19152b] via-[#13121e] to-[#11111c] p-7">
            {/* Subtle decorative glow */}
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-500/[0.07] blur-3xl" />

            <div className="relative">
              <div className="mb-7 flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-violet-300">
                  <span className="text-lg font-bold">02</span>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-violet-300">
                    Communication
                  </p>

                  <h3 className="mt-2 text-2xl font-bold text-white">
                    ExplainTech
                  </h3>
                </div>
              </div>

              <p className="text-sm leading-7 text-slate-400">
                Bridge the gap between knowing a technical concept and
                communicating it effectively. Practice explaining concepts and
                receive AI-driven feedback on how you express your
                understanding.
              </p>

              {/* Feature highlights */}
              <div className="mt-7 space-y-4">
                <div className="flex gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-400/15 bg-violet-500/10 text-sm text-violet-300">
                    A
                  </div>

                  <div>
                    <p className="text-sm font-medium text-slate-200">
                      Communication Analysis
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Improve clarity, sentence formation and professional
                      expression.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-400/15 bg-violet-500/10 text-sm text-violet-300">
                    C
                  </div>

                  <div>
                    <p className="text-sm font-medium text-slate-200">
                      CLEAR Framework
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Structure your answers through concept, logic, examples,
                      advantages and reasoning.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-violet-400/15 bg-violet-500/10 text-sm text-violet-300">
                    ↗
                  </div>

                  <div>
                    <p className="text-sm font-medium text-slate-200">
                      Guided Improvement
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Review corrections, professional answers and actionable
                      feedback.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation */}
            <div className="relative mt-auto pt-8">
              <Link
                href="/explain-tech"
                className="group flex w-full items-center justify-between rounded-xl border border-violet-400/20 bg-violet-500/10 px-5 py-4 text-sm font-semibold text-violet-200 transition hover:border-violet-400/40 hover:bg-violet-500/20 hover:text-white"
              >
                <span>Explore ExplainTech</span>

                <span className="transition group-hover:translate-x-1">→</span>
              </Link>

              <p className="mt-3 text-center text-xs text-slate-500">
                Practice. Analyze. Improve.
              </p>
            </div>
          </div>

          {/* Project Interview Coach */}
          <div className="lg:col-span-3 relative overflow-hidden rounded-3xl border border-cyan-400/20 bg-gradient-to-br from-[#12232d] via-[#111923] to-[#11111c] p-7">
            {/* Decorative glow */}
            <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-cyan-500/[0.08] blur-3xl" />

            <div className="relative flex flex-col justify-between gap-8 md:flex-row md:items-center">
              {/* Module Information */}
              <div className="max-w-2xl">
                <div className="mb-6 flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-500/10 text-cyan-300">
                    <span className="text-lg font-bold">03</span>
                  </div>

                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">
                      Project Preparation
                    </p>

                    <h3 className="mt-2 text-2xl font-bold text-white">
                      Project Interview Coach
                    </h3>
                  </div>
                </div>

                <p className="text-sm leading-7 text-slate-400">
                  Turn your resume projects into interview preparation
                  opportunities. Upload your resume, let AI understand your
                  projects and technologies, and practice answering
                  project-specific technical questions.
                </p>

                {/* Features */}
                <div className="mt-6 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-sm font-semibold text-slate-200">
                      Resume Analysis
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Extract projects and technologies from your resume.
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-sm font-semibold text-slate-200">
                      AI Project Questions
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Practice project-specific and adaptive follow-up
                      questions.
                    </p>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                    <p className="text-sm font-semibold text-slate-200">
                      Performance Report
                    </p>
                    <p className="mt-2 text-xs leading-5 text-slate-500">
                      Evaluate technical understanding and project explanations.
                    </p>
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <div className="relative w-full shrink-0 md:w-64">
                <div className="mb-5 rounded-2xl border border-cyan-400/15 bg-cyan-500/[0.06] p-5">
                  <p className="text-xs uppercase tracking-wider text-cyan-300">
                    Your Project. Your Answers.
                  </p>

                  <p className="mt-3 text-sm leading-6 text-slate-400">
                    Understand your implementation, justify your technology
                    choices, and confidently explain your work.
                  </p>
                </div>

                <Link
                  href="/project-coach"
                  className="group flex w-full items-center justify-between rounded-xl border border-cyan-400/20 bg-cyan-500/10 px-5 py-4 text-sm font-semibold text-cyan-200 transition hover:border-cyan-400/40 hover:bg-cyan-500/20 hover:text-white"
                >
                  <span>Explore Project Coach</span>

                  <span className="transition group-hover:translate-x-1">
                    →
                  </span>
                </Link>

                <p className="mt-3 text-center text-xs text-slate-500">
                  Upload. Practice. Improve.
                </p>
              </div>
            </div>
          </div>

          {/* Interview History */}
          <div className="lg:col-span-3 rounded-3xl border border-white/10 bg-[#11111c] p-7">
            <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] text-slate-400">
                  <span className="text-lg">04</span>
                </div>

                <h3 className="text-2xl font-bold">Interview History</h3>

                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">
                  Review previous interview sessions and revisit your interview
                  performance.
                </p>
              </div>

              <Link
                href="/reports"
                className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-4 py-2 text-sm font-semibold text-indigo-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/20 hover:text-white"
              >
                View Reports →
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {sessions.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-10 text-center">
                  <p className="font-medium text-slate-300">
                    No interviews yet
                  </p>

                  <p className="mt-2 text-sm text-slate-500">
                    Your completed and ongoing sessions will appear here.
                  </p>
                </div>
              ) : (
                sessions.map((session) => (
                  <div
                    key={session.id}
                    className="rounded-2xl border border-white/10 bg-[#171725] p-5 transition hover:border-indigo-400/30"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="font-semibold text-white">
                        {session.subject}
                      </h4>

                      <span className="rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
                        {session.status}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <p className="text-xs text-slate-500">Difficulty</p>
                        <p className="mt-1 text-sm font-medium text-slate-300">
                          {session.difficulty}
                        </p>
                      </div>

                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <p className="text-xs text-slate-500">Questions</p>
                        <p className="mt-1 text-sm font-medium text-slate-300">
                          {session.questionCount ?? "—"}
                        </p>
                      </div>

                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <p className="text-xs text-slate-500">Duration</p>
                        <p className="mt-1 text-sm font-medium text-slate-300">
                          {session.durationMinutes
                            ? `${session.durationMinutes} minutes`
                            : "—"}
                        </p>
                      </div>

                      <div className="rounded-xl bg-white/[0.03] p-3">
                        <p className="text-xs text-slate-500">Created</p>
                        <p className="mt-1 text-sm font-medium text-slate-300">
                          {new Date(session.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-16 border-t border-white/10 px-5 py-7 text-center">
        <p className="text-sm text-slate-500">
          InterviewIQ
          <span className="mx-2 text-indigo-400">•</span>
          Understand. Explain. Improve. Succeed.
        </p>
      </footer>
    </main>
  );
}
