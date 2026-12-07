
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getToken, getAuthHeaders, clearAuth } from "../lib/auth";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

// -------------------- TYPES --------------------

type SpeechResult = {
  isFinal: boolean;
  0: {
    transcript: string;
  };
};

type SpeechResultEvent = Event & {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
};

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: Event) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognitionInstance;
}

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

type Message = {
  role: "AI" | "STUDENT";
  text: string;
  time: string;
};

type StartResponse = {
  sessionId: number;
  topic: string;
  assistantMessage: string;
};

type TurnResponse = {
  assistantMessage: string;
  responseType: string;
  coachingTip: string;
  shouldRetry: boolean;
};

type FinishResponse = {
  overallScore: number;
  clarity: number;
  sentenceStructure: number;
  organization: number;
  professionalExpression: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
  practiceRecommendation: string;
};

type HistoryItem = {
  id: number;
  topic: string;
  communicationScore: number | null;
  status: string;
  createdAt: string;
};

type HistoryDetail = {
  id: number;
  topic: string;
  conversation: string;
  overallScore: number | null;
  clarity: number | null;
  sentenceStructure: number | null;
  organization: number | null;
  professionalExpression: number | null;
  feedback: string;
  strengths: string[];
  improvements: string[];
  practiceRecommendation: string;
  status: string;
  createdAt: string;
  completedAt: string | null;
};

// -------------------- HELPERS --------------------

function getTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getErrorMessage(data: unknown, fallback: string) {
  if (data && typeof data === "object") {
    const result = data as Record<string, unknown>;
    return (
      (typeof result.message === "string" && result.message) ||
      (typeof result.detail === "string" && result.detail) ||
      fallback
    );
  }

  return fallback;
}

// -------------------- PAGE --------------------

export default function ExplainTechPage() {
  const router = useRouter();

  // Authentication
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Session
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [topic, setTopic] = useState("");
  const [sessionActive, setSessionActive] = useState(false);

  // Conversation
  const [messages, setMessages] = useState<Message[]>([]);
  const [draftTranscript, setDraftTranscript] = useState("");

  // Voice
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);

  // API states
  const [starting, setStarting] = useState(false);
  const [sending, setSending] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");

  // Report
  const [report, setReport] = useState<FinishResponse | null>(null);

  // History
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedHistory, setSelectedHistory] =
  useState<HistoryDetail | null>(null);

const [detailLoading, setDetailLoading] = useState(false);

  // Refs
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalTranscriptRef = useRef("");
  const interimTranscriptRef = useRef("");
  const transcriptRef = useRef("");
  const speakingRef = useRef(false);

  // -------------------- AUTHENTICATION --------------------

  const handleUnauthorized = useCallback(() => {
    clearAuth();
    localStorage.removeItem("interviewiq_user");
    router.replace("/login");
  }, [router]);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login");
    } else {
      setCheckingAuth(false);
    }
  }, [router]);

  // -------------------- API HELPER --------------------

  const apiRequest = useCallback(
    async (endpoint: string, options: RequestInit = {}) => {
      const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
          ...getAuthHeaders(),
          ...(options.headers || {}),
        },
      });

      if (response.status === 401) {
        handleUnauthorized();
        throw new Error("Your session has expired. Please log in again.");
      }

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          getErrorMessage(data, "Something went wrong. Please try again."),
        );
      }

      return data;
    },
    [handleUnauthorized],
  );

  // -------------------- LOAD HISTORY --------------------

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);

    try {
      const data = await apiRequest("/api/explain-tech/history");

      const historyData = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : [];
      setHistory(historyData);
    } catch (err) {
      console.error("Unable to load ExplainTech history:", err);
    } finally {
      setHistoryLoading(false);
    }
  }, [apiRequest]);

  useEffect(() => {
    if (!checkingAuth) {
      loadHistory();
    }
  }, [checkingAuth, loadHistory]);

  async function handleViewHistory(sessionId: number) {
  setDetailLoading(true);
  setError("");
  setSelectedHistory(null);

  try {
    const data: HistoryDetail = await apiRequest(
      `/api/explain-tech/${sessionId}`
    );

    setSelectedHistory(data);

    setTimeout(() => {
      document.getElementById("history-report")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Unable to load this session report."
    );
  } finally {
    setDetailLoading(false);
  }
}

  // -------------------- SPEECH SYNTHESIS --------------------

  const speakMessage = useCallback((message: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);

    utterance.lang = "en-US";
    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;

    speakingRef.current = true;
    setIsSpeaking(true);

    utterance.onend = () => {
      speakingRef.current = false;
      setIsSpeaking(false);
    };

    utterance.onerror = () => {
      speakingRef.current = false;
      setIsSpeaking(false);
    };

    window.speechSynthesis.speak(utterance);
  }, []);

  // -------------------- MICROPHONE --------------------

  function startSpeaking() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSpeechSupported(false);
      setError(
        "Speech recognition is not supported in this browser. Please use Google Chrome.",
      );
      return;
    }

    if (!sessionActive || sending || isSpeaking) {
      return;
    }

    setError("");

    recognitionRef.current?.abort();

    finalTranscriptRef.current = "";
    interimTranscriptRef.current = "";
    transcriptRef.current = "";
    setDraftTranscript("");

    const recognition = new SpeechRecognition();

    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let newFinal = "";
      let newInterim = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];

        if (result.isFinal) {
          newFinal += result[0].transcript + " ";
        } else {
          newInterim += result[0].transcript;
        }
      }

      finalTranscriptRef.current += newFinal;
      interimTranscriptRef.current = newInterim;

      const combined =
        finalTranscriptRef.current + interimTranscriptRef.current;

      transcriptRef.current = combined;
      setDraftTranscript(combined);
    };

    recognition.onerror = (event) => {
      const speechEvent = event as Event & { error?: string };

      if (
        speechEvent.error === "not-allowed" ||
        speechEvent.error === "service-not-allowed"
      ) {
        setError(
          "Microphone permission was denied. Please allow microphone access in your browser.",
        );
      } else if (speechEvent.error !== "no-speech" &&
                 speechEvent.error !== "aborted") {
        setError("Speech recognition encountered an error. Please try again.");
      }

      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setError("Unable to start microphone recognition. Please try again.");
      setIsListening(false);
    }
  }

  function stopSpeaking() {
    recognitionRef.current?.stop();
    setIsListening(false);
  }

  // -------------------- START SESSION --------------------

  async function handleStartSession() {
    setStarting(true);
    setError("");
    setReport(null);
    setSelectedHistory(null);
    setMessages([]);
    setDraftTranscript("");
    setSessionId(null);

    try {
      const data: StartResponse = await apiRequest(
        "/api/explain-tech/start",
        {
          method: "POST",
        },
      );

      setSessionId(data.sessionId);
      setTopic(data.topic);
      setSessionActive(true);

      const openingMessage: Message = {
        role: "AI",
        text: data.assistantMessage,
        time: getTime(),
      };

      setMessages([openingMessage]);

      speakMessage(data.assistantMessage);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start your ExplainTech session.",
      );
    } finally {
      setStarting(false);
    }
  }

  // -------------------- SEND ANSWER --------------------

  async function handleSendAnswer() {
    if (!sessionId || !sessionActive) {
      return;
    }

    const answer = transcriptRef.current.trim();

    if (!answer) {
      setError("Please speak your answer before submitting.");
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setSending(true);
    setError("");

    const studentMessage: Message = {
      role: "STUDENT",
      text: answer,
      time: getTime(),
    };

    setMessages((previous) => [...previous, studentMessage]);

    try {
      const data: TurnResponse = await apiRequest(
        `/api/explain-tech/${sessionId}/turn`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            answerText: answer,
          }),
        },
      );

      const aiMessage: Message = {
        role: "AI",
        text: data.assistantMessage,
        time: getTime(),
      };

      setMessages((previous) => [...previous, aiMessage]);

      // Reset transcript for the next answer
      finalTranscriptRef.current = "";
      interimTranscriptRef.current = "";
      transcriptRef.current = "";
      setDraftTranscript("");

      // AI responds aloud
      speakMessage(data.assistantMessage);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to send your explanation.",
      );
    } finally {
      setSending(false);
    }
  }

  // -------------------- FINISH SESSION --------------------

  async function handleFinishSession() {
    if (!sessionId) {
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }

    setFinishing(true);
    setError("");

    try {
      const data: FinishResponse = await apiRequest(
        `/api/explain-tech/${sessionId}/finish`,
        {
          method: "POST",
        },
      );

      setReport(data);
      setSessionActive(false);
      setSessionId(null);

      await loadHistory();

      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: "smooth",
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to finish the session.",
      );
    } finally {
      setFinishing(false);
    }
  }

  // -------------------- CLEANUP --------------------

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();

      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // -------------------- LOADING SCREEN --------------------

  if (checkingAuth) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#09090f] text-white">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-indigo-500/20 border-t-violet-400" />
          <p className="mt-5 text-sm text-slate-400">
            Preparing ExplainTech...
          </p>
        </div>
      </main>
    );
  }

  // -------------------- UI --------------------

  return (
    <main className="min-h-screen bg-[#09090f] text-white">

      {/* NAVBAR */}

      <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#09090f]/90 px-5 py-4 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between">

          <div>
            <Link href="/" className="text-2xl font-extrabold tracking-tight">
              <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
                InterviewIQ
              </span>
            </Link>

            <p className="text-xs text-slate-500">
              Understand. Explain. Improve. Succeed.
            </p>
          </div>

          <Link
            href="/"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 transition hover:border-indigo-400/40 hover:text-white"
          >
            ← Main Dashboard
          </Link>

        </div>
      </nav>

      <div className="mx-auto max-w-7xl px-5 py-10">

        {/* HEADER */}

        <section className="mb-10">

          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            ExplainTech · Communication Practice
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">
            You know the concept.
            <br />
            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-fuchsia-400 bg-clip-text text-transparent">
              Now learn to explain it.
            </span>
          </h1>

          <p className="mt-5 max-w-3xl leading-7 text-slate-400">
            Build the ability to explain technical concepts naturally.
            Practice spontaneous questions, improve your communication,
            and learn to express your knowledge clearly in interviews.
          </p>

        </section>

        {/* HOW IT WORKS */}

        {!sessionActive && !report && (

          <section className="mb-10 rounded-3xl border border-indigo-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-6">

            <h2 className="text-xl font-bold">
              Your AI communication coach
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-400">
              No topic selection and no prepared answers. Your AI coach
              chooses the topic and guides the conversation based on
              your responses.
            </p>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

              {[
                {
                  number: "01",
                  title: "Think independently",
                  text: "Get an unexpected technical question.",
                },
                {
                  number: "02",
                  title: "Speak naturally",
                  text: "Explain your understanding using your voice.",
                },
                {
                  number: "03",
                  title: "Improve through dialogue",
                  text: "Answer adaptive follow-up questions.",
                },
                {
                  number: "04",
                  title: "Track your progress",
                  text: "Review feedback and communication scores.",
                },
              ].map((item) => (

                <div
                  key={item.number}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-sm font-bold text-indigo-300">
                    {item.number}
                  </div>

                  <h3 className="mt-4 font-semibold">
                    {item.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    {item.text}
                  </p>
                </div>

              ))}

            </div>

          </section>

        )}

        {/* SESSION START */}

        {!sessionActive && !report && (

          <section className="mb-10 grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">

            <div className="flex flex-col justify-center rounded-3xl border border-white/10 bg-[#11111c] p-8">

              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-2xl">
                <span>🎙</span>
              </div>

              <h2 className="mt-6 text-2xl font-bold">
                Ready to practice?
              </h2>

              <p className="mt-3 max-w-xl leading-7 text-slate-400">
                Start a conversation with your AI coach. It will select
                a technical concept, listen to your explanation, and
                help you improve through follow-up questions.
              </p>

              {error && (
                <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                  {error}
                </div>
              )}

              <button
                type="button"
                onClick={handleStartSession}
                disabled={starting}
                className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-4 font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-50 sm:w-fit"
              >
                {starting ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Preparing your session...
                  </>
                ) : (
                  <>
                    Start ExplainTech Session
                    <span>→</span>
                  </>
                )}
              </button>

            </div>

            <div className="rounded-3xl border border-violet-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-7">

              <h3 className="text-xl font-bold">
                What your coach focuses on
              </h3>

              <div className="mt-6 space-y-5">

                {[
                  ["Clarity", "Can you express your ideas clearly?"],
                  ["Sentence structure", "Are your sentences grammatically clear?"],
                  ["Organization", "Can you explain ideas in a logical order?"],
                  ["Professional expression", "Can you communicate naturally in an interview?"],
                  ["Technical understanding", "Is your explanation conceptually correct?"],
                ].map(([title, description]) => (

                  <div key={title} className="flex gap-3">

                    <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-300">
                      ✓
                    </span>

                    <div>
                      <h4 className="font-semibold">{title}</h4>
                      <p className="mt-1 text-sm leading-6 text-slate-400">
                        {description}
                      </p>
                    </div>

                  </div>

                ))}

              </div>

            </div>

          </section>

        )}

        {/* ACTIVE SESSION */}

        {sessionActive && (

          <section className="grid gap-8 lg:grid-cols-[1.5fr_0.7fr]">

            {/* CONVERSATION AREA */}

            <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#11111c]">

              {/* SESSION HEADER */}

              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 p-6">

                <div>
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      Session Active
                    </span>
                  </div>

                  <h2 className="mt-2 text-xl font-bold">
                    {topic || "Technical Practice"}
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    ExplainTech conversation
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleFinishSession}
                  disabled={finishing || sending}
                  className="rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                >
                  {finishing ? "Generating report..." : "Finish Session"}
                </button>

              </div>

              {/* AI STATUS */}

              <div className="border-b border-white/10 bg-gradient-to-r from-indigo-500/[0.06] to-violet-500/[0.06] p-5">

                <div className="flex items-center gap-4">

                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10 text-xl">
                    ✦
                  </div>

                  <div>
                    <h3 className="font-semibold">Your AI Coach</h3>

                    <p className="mt-1 text-sm text-slate-400">
                      {isSpeaking
                        ? "Speaking to you..."
                        : sending
                          ? "Thinking about your response..."
                          : isListening
                            ? "Listening to your explanation..."
                            : "Ready for your response"}
                    </p>
                  </div>

                  <div className="ml-auto flex items-center gap-1.5">
                    {isSpeaking ? (
                      <>
                        <span className="h-3 w-1 animate-pulse rounded-full bg-violet-400" />
                        <span className="h-5 w-1 animate-pulse rounded-full bg-violet-400" />
                        <span className="h-4 w-1 animate-pulse rounded-full bg-violet-400" />
                        <span className="h-2 w-1 animate-pulse rounded-full bg-violet-400" />
                      </>
                    ) : (
                      <span className="text-xs text-slate-500">
                        AI Coach
                      </span>
                    )}
                  </div>

                </div>

              </div>

              {/* CHAT MESSAGES */}

              <div className="max-h-[560px] min-h-[300px] space-y-6 overflow-y-auto p-6">

                {messages.map((message, index) => (

                  <div
                    key={`${index}-${message.role}`}
                    className={`flex gap-3 ${
                      message.role === "STUDENT"
                        ? "flex-row-reverse"
                        : ""
                    }`}
                  >

                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm ${
                        message.role === "AI"
                          ? "bg-violet-500/15 text-violet-300"
                          : "bg-indigo-500/15 text-indigo-300"
                      }`}
                    >
                      {message.role === "AI" ? "✦" : "Y"}
                    </div>

                    <div
                      className={`max-w-[85%] rounded-2xl p-4 ${
                        message.role === "AI"
                          ? "border border-violet-400/15 bg-violet-500/[0.06]"
                          : "border border-indigo-400/15 bg-indigo-500/[0.08]"
                      }`}
                    >

                      <div className="mb-2 flex items-center justify-between gap-4">
                        <span className="text-xs font-semibold text-slate-300">
                          {message.role === "AI" ? "AI Coach" : "You"}
                        </span>

                        <span className="text-[10px] text-slate-500">
                          {message.time}
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                        {message.text}
                      </p>

                    </div>

                  </div>

                ))}

                {sending && (
                  <div className="flex items-center gap-3 text-sm text-slate-400">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300">
                      ✦
                    </div>

                    <div className="flex items-center gap-2">
                      AI is thinking
                      <span className="flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:150ms]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-violet-400 [animation-delay:300ms]" />
                      </span>
                    </div>
                  </div>
                )}

              </div>

              {/* MICROPHONE AREA */}

              <div className="border-t border-white/10 bg-[#0e0e19] p-6">

                <div className="mb-5 text-center">

                  <div
                    className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full transition-all ${
                      isListening
                        ? "bg-red-500/15 ring-4 ring-red-500/10"
                        : "bg-indigo-500/10"
                    }`}
                  >
                    <span
                      className={`text-3xl ${
                        isListening ? "text-red-400" : "text-indigo-300"
                      }`}
                    >
                      🎙
                    </span>
                  </div>

                  <h3 className="mt-4 font-semibold">
                    {isListening
                      ? "Listening to you..."
                      : isSpeaking
                        ? "Listen to your AI coach"
                        : "Your turn to speak"}
                  </h3>

                  <p className="mt-2 text-sm text-slate-500">
                    {isListening
                      ? "Explain the concept naturally. Your words will appear below."
                      : "Take your time and explain the concept in your own words."}
                  </p>

                </div>

                {/* MICROPHONE BUTTONS */}

                <div className="flex flex-wrap justify-center gap-3">

                  <button
                    type="button"
                    onClick={isListening ? stopSpeaking : startSpeaking}
                    disabled={sending || isSpeaking}
                    className={`rounded-xl px-6 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                      isListening
                        ? "border border-red-400/20 bg-red-500/10 text-red-300 hover:bg-red-500/20"
                        : "bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-500 hover:to-violet-500"
                    }`}
                  >
                    {isListening ? "Stop Recording" : "Start Speaking"}
                  </button>

                  <button
                    type="button"
                    onClick={handleSendAnswer}
                    disabled={
                      sending ||
                      isListening ||
                      !draftTranscript.trim()
                    }
                    className="rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-indigo-400/30 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {sending ? "Sending..." : "Submit Explanation →"}
                  </button>

                </div>

                {/* TRANSCRIPT */}

                <div className="mt-6">

                  <div className="mb-2 flex items-center justify-between gap-3">

                    <label className="text-sm font-medium text-slate-300">
                      Live speech transcript
                    </label>

                    {draftTranscript.trim() && (
                      <button
                        type="button"
                        onClick={() => {
                          finalTranscriptRef.current = "";
                          interimTranscriptRef.current = "";
                          transcriptRef.current = "";
                          setDraftTranscript("");
                        }}
                        className="text-xs text-slate-500 transition hover:text-red-300"
                      >
                        Clear
                      </button>
                    )}

                  </div>

                  <textarea
                    value={draftTranscript}
                    onChange={(event) => {
                      const value = event.target.value;
                      transcriptRef.current = value;
                      finalTranscriptRef.current = value;
                      interimTranscriptRef.current = "";
                      setDraftTranscript(value);
                    }}
                    rows={4}
                    placeholder="Your spoken explanation will appear here..."
                    className="w-full resize-y rounded-xl border border-white/10 bg-[#09090f] px-4 py-3 text-sm leading-7 text-white outline-none transition placeholder:text-slate-600 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/20"
                  />

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Review your transcript and correct any speech recognition
                    mistakes before submitting.
                  </p>

                </div>

                {error && (
                  <div className="mt-5 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                    {error}
                  </div>
                )}

                {!speechSupported && (
                  <p className="mt-3 text-xs text-amber-300">
                    Please use Google Chrome for microphone-based practice.
                  </p>
                )}

              </div>

            </div>

            {/* RIGHT SIDEBAR */}

            <div className="space-y-6">

              <div className="rounded-3xl border border-violet-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-6">

                <h3 className="text-lg font-bold">
                  Practice reminders
                </h3>

                <div className="mt-5 space-y-5">

                  {[
                    {
                      title: "Start with the main idea",
                      text: "Explain what the concept means before going into details.",
                    },
                    {
                      title: "Explain the logic",
                      text: "Describe how it works in your own words.",
                    },
                    {
                      title: "Give an example",
                      text: "Use a practical example to make your answer clear.",
                    },
                    {
                      title: "Think before answering",
                      text: "Take a moment to organize your thoughts. You don't need to rush.",
                    },
                  ].map((item, index) => (

                    <div key={index} className="flex gap-3">

                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-xs font-bold text-indigo-300">
                        {index + 1}
                      </div>

                      <div>
                        <h4 className="text-sm font-semibold">
                          {item.title}
                        </h4>

                        <p className="mt-1 text-xs leading-5 text-slate-400">
                          {item.text}
                        </p>
                      </div>

                    </div>

                  ))}

                </div>

              </div>

              <div className="rounded-3xl border border-white/10 bg-[#11111c] p-6">

                <h3 className="font-bold">
                  Remember
                </h3>

                <p className="mt-3 text-sm leading-7 text-slate-400">
                  Your goal is not to sound like a textbook. Your goal is
                  to communicate your understanding clearly, logically,
                  and naturally.
                </p>

                <div className="mt-5 rounded-xl border border-indigo-400/15 bg-indigo-500/[0.05] p-4">
                  <p className="text-sm font-medium text-indigo-300">
                    Understand first. Express clearly. Improve continuously.
                  </p>
                </div>

              </div>

              <div className="rounded-3xl border border-white/10 bg-[#11111c] p-6">

                <h3 className="font-bold">
                  Session controls
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-400">
                  You can finish your practice whenever you feel ready.
                  Your conversation will be evaluated and saved.
                </p>

                <button
                  type="button"
                  onClick={handleFinishSession}
                  disabled={finishing || sending}
                  className="mt-5 w-full rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300 transition hover:bg-red-500/20 disabled:opacity-50"
                >
                  {finishing ? "Preparing report..." : "End Practice Session"}
                </button>

              </div>

            </div>

          </section>

        )}

        {/* FINAL REPORT */}

        {report && (

          <section className="mt-10 space-y-7">

            <div className="rounded-3xl border border-indigo-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-7">

              <div className="flex flex-wrap items-center justify-between gap-6">

                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                    Session Completed
                  </div>

                  <h2 className="mt-4 text-3xl font-extrabold">
                    Your Communication Report
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    Review your communication performance and identify
                    what to improve in your next practice session.
                  </p>
                </div>

                <div className="flex h-32 w-32 flex-col items-center justify-center rounded-3xl border border-violet-400/20 bg-violet-500/10">
                  <span className="text-4xl font-extrabold text-violet-300">
                    {report.overallScore}
                  </span>
                  <span className="mt-1 text-xs text-slate-400">
                    Overall Score
                  </span>
                </div>

              </div>

              {/* SCORE DIMENSIONS */}

              <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

                {[
                  {
                    name: "Clarity",
                    score: report.clarity,
                    icon: "◈",
                  },
                  {
                    name: "Sentence Structure",
                    score: report.sentenceStructure,
                    icon: "≋",
                  },
                  {
                    name: "Organization",
                    score: report.organization,
                    icon: "▤",
                  },
                  {
                    name: "Professional Expression",
                    score: report.professionalExpression,
                    icon: "✦",
                  },
                ].map((item) => (

                  <div
                    key={item.name}
                    className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                  >

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-slate-400">
                        {item.name}
                      </span>

                      <span className="text-indigo-300">
                        {item.icon}
                      </span>
                    </div>

                    <div className="mt-3 flex items-end gap-1">
                      <span className="text-3xl font-bold">
                        {item.score}
                      </span>
                      <span className="mb-1 text-xs text-slate-500">
                        /100
                      </span>
                    </div>

                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-700"
                        style={{
                          width: `${Math.max(0, Math.min(100, item.score))}%`,
                        }}
                      />
                    </div>

                  </div>

                ))}

              </div>

              {/* GENERAL FEEDBACK */}

              <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.03] p-6">

                <h3 className="font-bold">
                  AI Coach Feedback
                </h3>

                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-400">
                  {report.feedback}
                </p>

              </div>

            </div>

            {/* STRENGTHS AND IMPROVEMENTS */}

            <div className="grid gap-6 md:grid-cols-2">

              <div className="rounded-3xl border border-emerald-400/15 bg-[#11111c] p-6">

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-300">
                    ✓
                  </div>

                  <h3 className="text-xl font-bold">
                    Your strengths
                  </h3>
                </div>

                <div className="mt-6 space-y-3">

                  {report.strengths?.length ? (
                    report.strengths.map((item, index) => (
                      <div
                        key={index}
                        className="flex gap-3 rounded-xl border border-emerald-400/10 bg-emerald-500/[0.03] p-4"
                      >
                        <span className="text-emerald-300">✦</span>
                        <p className="text-sm leading-6 text-slate-300">
                          {item}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">
                      No strengths were returned for this session.
                    </p>
                  )}

                </div>

              </div>

              <div className="rounded-3xl border border-amber-400/15 bg-[#11111c] p-6">

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-300">
                    ↑
                  </div>

                  <h3 className="text-xl font-bold">
                    Areas to improve
                  </h3>
                </div>

                <div className="mt-6 space-y-3">

                  {report.improvements?.length ? (
                    report.improvements.map((item, index) => (
                      <div
                        key={index}
                        className="flex gap-3 rounded-xl border border-amber-400/10 bg-amber-500/[0.03] p-4"
                      >
                        <span className="text-amber-300">✦</span>
                        <p className="text-sm leading-6 text-slate-300">
                          {item}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">
                      No improvement suggestions were returned.
                    </p>
                  )}

                </div>

              </div>

            </div>

            {/* RECOMMENDATION */}

            <div className="rounded-3xl border border-violet-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-7">

              <h3 className="text-xl font-bold">
                Your next practice recommendation
              </h3>

              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                {report.practiceRecommendation}
              </p>

              <button
                type="button"
                onClick={() => {
                  setReport(null);
                  setMessages([]);
                  setTopic("");
                  setDraftTranscript("");
                  setSessionActive(false);
                  setError("");

                  window.scrollTo({
                    top: 0,
                    behavior: "smooth",
                  });
                }}
                className="mt-7 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500"
              >
                Practice Another Session →
              </button>

            </div>

          </section>

        )}

        {/* SESSION HISTORY */}

        {!sessionActive && (

          <section className="mt-12">

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

              <div>
                <h2 className="text-2xl font-bold">
                  Your Practice History
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Track your communication practice over time.
                </p>
              </div>

              <button
                type="button"
                onClick={loadHistory}
                disabled={historyLoading}
                className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 transition hover:border-indigo-400/30 hover:text-white disabled:opacity-50"
              >
                {historyLoading ? "Refreshing..." : "↻ Refresh"}
              </button>

            </div>

            {historyLoading && history.length === 0 ? (

              <div className="rounded-2xl border border-white/10 bg-[#11111c] p-8 text-center text-sm text-slate-400">
                Loading your practice history...
              </div>

            ) : history.length === 0 ? (

              <div className="rounded-3xl border border-white/10 bg-[#11111c] p-10 text-center">

                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/10 text-2xl">
                  ◷
                </div>

                <h3 className="mt-5 text-lg font-bold">
                  No practice sessions yet
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Your completed ExplainTech sessions will appear here.
                </p>

              </div>

            ) : (

              <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#11111c]">

                {history.map((item, index) => (

                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-5 p-5 ${
                      index !== history.length - 1
                        ? "border-b border-white/10"
                        : ""
                    }`}
                  >

                    <div className="flex items-center gap-4">

                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300">
                        ✦
                      </div>

                      <div>
                        <h3 className="font-semibold">
                          {item.topic || "Technical Practice"}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          {item.createdAt
                            ? new Date(item.createdAt).toLocaleString()
                            : "Date unavailable"}
                        </p>
                      </div>

                    </div>

                    <div className="flex items-center gap-5">

                      <div className="text-right">
                        <p className="text-xs text-slate-500">
                          Communication score
                        </p>

                        <p className="mt-1 text-lg font-bold text-violet-300">
                          {item.communicationScore ?? "—"}
                          {item.communicationScore !== null ? "/100" : ""}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                          item.status === "COMPLETED"
                            ? "border border-emerald-400/20 bg-emerald-500/10 text-emerald-300"
                            : "border border-amber-400/20 bg-amber-500/10 text-amber-300"
                        }`}
                      >
                        {item.status}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleViewHistory(item.id)}
                        disabled={detailLoading}
                        className="rounded-xl border border-indigo-400/20 bg-indigo-500/10 px-4 py-2 text-sm font-semibold text-indigo-300 transition hover:border-indigo-400/40 hover:bg-indigo-500/20 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        View Report →
                      </button>

                    </div>

                  </div>

                ))}

              </div>

            )}

          </section>

        )}

      </div>


        {/* SELECTED PREVIOUS SESSION REPORT */}

        {detailLoading && (
          <div
            role="status"
            aria-live="polite"
            className="mt-8 rounded-2xl border border-white/10 bg-[#11111c] p-8 text-center text-slate-400"
          >
            Loading your previous session report...
          </div>
        )}

        {selectedHistory && (
          <section
            id="history-report"
            aria-labelledby="history-report-title"
            className="mt-8 space-y-6 scroll-mt-28"
          >
            <div className="rounded-3xl border border-indigo-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-7">
              <div className="flex flex-wrap items-center justify-between gap-5">
                <div>
                  <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                    {selectedHistory.status || "Previous session"}
                  </span>

                  <h2 id="history-report-title" className="mt-4 text-2xl font-bold">
                    {selectedHistory.topic || "Technical Practice"}
                  </h2>

                  <p className="mt-2 text-sm text-slate-400">
                    Completed:{" "}
                    {selectedHistory.completedAt
                      ? new Date(selectedHistory.completedAt).toLocaleString()
                      : "Date unavailable"}
                  </p>
                </div>

                <div className="flex h-28 w-28 flex-col items-center justify-center rounded-2xl border border-violet-400/20 bg-violet-500/10">
                  <span className="text-3xl font-extrabold text-violet-300">
                    {selectedHistory.overallScore ?? "—"}
                  </span>
                  <span className="text-xs text-slate-400">Overall Score</span>
                </div>
              </div>

              {/* SCORE DIMENSIONS */}

              <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { name: "Clarity", score: selectedHistory.clarity },
                  {
                    name: "Sentence Structure",
                    score: selectedHistory.sentenceStructure,
                  },
                  {
                    name: "Organization",
                    score: selectedHistory.organization,
                  },
                  {
                    name: "Professional Expression",
                    score: selectedHistory.professionalExpression,
                  },
                ].map((scoreItem) => {
                  const score =
                    typeof scoreItem.score === "number"
                      ? Math.max(0, Math.min(100, scoreItem.score))
                      : null;

                  return (
                    <div
                      key={scoreItem.name}
                      className="rounded-2xl border border-white/10 bg-white/[0.03] p-5"
                    >
                      <p className="text-sm text-slate-400">{scoreItem.name}</p>

                      <p className="mt-3 text-2xl font-bold text-violet-300">
                        {scoreItem.score ?? "—"}
                        {typeof scoreItem.score === "number" ? "/100" : ""}
                      </p>

                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/5">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
                          style={{ width: `${score ?? 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* AI FEEDBACK */}

              <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <h3 className="font-bold">AI Coach Feedback</h3>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-400">
                  {selectedHistory.feedback || "No feedback available."}
                </p>
              </div>
            </div>

            {/* STRENGTHS AND IMPROVEMENTS */}

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-emerald-400/15 bg-[#11111c] p-6">
                <h3 className="text-xl font-bold text-emerald-300">
                  ✓ Your strengths
                </h3>

                <div className="mt-5 space-y-3">
                  {selectedHistory.strengths?.length ? (
                    selectedHistory.strengths.map((strength, index) => (
                      <div
                        key={`${index}-${strength}`}
                        className="rounded-xl border border-emerald-400/10 bg-emerald-500/[0.03] p-4"
                      >
                        <p className="text-sm leading-6 text-slate-300">
                          ✦ {strength}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">
                      No strengths saved for this session.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-3xl border border-amber-400/15 bg-[#11111c] p-6">
                <h3 className="text-xl font-bold text-amber-300">
                  ↑ Areas to improve
                </h3>

                <div className="mt-5 space-y-3">
                  {selectedHistory.improvements?.length ? (
                    selectedHistory.improvements.map((improvement, index) => (
                      <div
                        key={`${index}-${improvement}`}
                        className="rounded-xl border border-amber-400/10 bg-amber-500/[0.03] p-4"
                      >
                        <p className="text-sm leading-6 text-slate-300">
                          ✦ {improvement}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">
                      No improvement suggestions saved for this session.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* RECOMMENDATION */}

            <div className="rounded-3xl border border-violet-400/15 bg-gradient-to-br from-[#17162b] to-[#11111c] p-7">
              <h3 className="text-xl font-bold">
                Your next practice recommendation
              </h3>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-300">
                {selectedHistory.practiceRecommendation ||
                  "No recommendation was saved for this session."}
              </p>
            </div>

            {/* CONVERSATION TRANSCRIPT */}

            <div className="rounded-3xl border border-white/10 bg-[#11111c] p-7">
              <h3 className="text-xl font-bold">Complete Conversation</h3>
              <p className="mt-2 text-sm text-slate-400">
                Review how the conversation progressed between you and your AI coach.
              </p>

              <div className="mt-6 max-h-[500px] overflow-y-auto rounded-2xl border border-white/10 bg-[#09090f] p-5">
                <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-slate-300">
                  {selectedHistory.conversation ||
                    "No conversation transcript available."}
                </pre>
              </div>

              <button
                type="button"
                onClick={() => setSelectedHistory(null)}
                className="mt-6 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-slate-300 transition hover:border-indigo-400/30 hover:text-white"
              >
                Close Report
              </button>
            </div>
          </section>
        )}

            {/* FOOTER */}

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
