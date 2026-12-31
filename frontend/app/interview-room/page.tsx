"use client";

import { useEffect, useRef, useState } from "react";
import { Room, RoomEvent, Track, DisconnectReason } from "livekit-client";
import { getAuthHeaders } from "../lib/auth";
import "./interview-room.css";
import Image from "next/image";

type TranscriptMessage = {
  id: string;
  speaker: "You" | "AI Interviewer";
  text: string;
  final: boolean;
};

type InterviewQuestion = {
  id: number;
  questionNumber: number;
  questionText: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

const ALLOWED_DURATIONS = [15, 30, 45, 60];

export default function InterviewRoomPage() {
  const agentClosingTextRef = useRef("");
  const completionStartedRef = useRef(false);
  const completionRetryTimerRef = useRef<number | null>(null);
  const completionRetryCountRef = useRef(0);

  const roomRef = useRef<Room | null>(null);
  const audioElementsRef = useRef<HTMLMediaElement[]>([]);

  const interviewStartedRef = useRef(false);
  const deadlineRef = useRef<number | null>(null);
  const expiryHandledRef = useRef(false);
  const durationRef = useRef<number | null>(null);
  const connectingRef = useRef(false);
  const completingRef = useRef(false);

  const refreshInFlightRef = useRef(false);

  // Interview connection states
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [agentConnected, setAgentConnected] = useState(false);
  const [agentSpeaking, setAgentSpeaking] = useState(false);
  const [interviewCompleted, setInterviewCompleted] = useState(false);

  // Transcript
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [error, setError] = useState("");

  // Interview configuration
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [durationMinutes, setDurationMinutes] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [startedAt, setStartedAt] = useState<Date | null>(null);
  const [sessionLoading, setSessionLoading] = useState(true);

  // Question and answer evaluation
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [answerMessage, setAnswerMessage] = useState("");

  const transcriptRef = useRef<TranscriptMessage[]>([]);
  const questionsRef = useRef<InterviewQuestion[]>([]);
  const answerStartIndexRef = useRef<Record<number, number>>({});
  const submittedQuestionIdsRef = useRef<Set<number>>(new Set());
  const answerSubmissionLocksRef = useRef<Set<number>>(new Set());
  const currentQuestionIndexRef = useRef(0);

  const currentQuestion = questions[currentQuestionIndex];

  const expectedQuestionCountRef = useRef<number | null>(null);
  const agentFinishedRef = useRef(false);

  const formatTime = (seconds: number) => {
    const safeSeconds = Math.max(0, seconds);
    const minutes = Math.floor(safeSeconds / 60);
    const remaining = safeSeconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(
      2,
      "0",
    )}`;
  };

  const formatInterviewDate = (date: Date) => {
    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const totalSeconds = (durationMinutes ?? 0) * 60;

  const progressPercentage =
    totalSeconds > 0
      ? Math.min(100, (remainingSeconds / totalSeconds) * 100)
      : 100;

  // Start the interview clock exactly once.
  const startInterviewClock = () => {
    if (interviewStartedRef.current) return;

    const selectedDuration = durationRef.current;

    if (
      selectedDuration === null ||
      !ALLOWED_DURATIONS.includes(selectedDuration)
    ) {
      console.error("Timer not started: invalid duration.", selectedDuration);
      return;
    }

    interviewStartedRef.current = true;
    expiryHandledRef.current = false;

    const startTime = new Date();

    deadlineRef.current = startTime.getTime() + selectedDuration * 60 * 1000;

    setStartedAt(startTime);
    setRemainingSeconds(selectedDuration * 60);

    console.log("Interview timer started:", {
      durationMinutes: selectedDuration,
      initialSeconds: selectedDuration * 60,
      deadline: new Date(deadlineRef.current).toLocaleString(),
    });
  };

  // Disconnect from LiveKit.
  const disconnectFromInterview = async () => {
    const room = roomRef.current;

    // Clear the room reference before disconnecting to prevent duplicate calls.
    roomRef.current = null;

    if (completionRetryTimerRef.current !== null) {
      window.clearTimeout(completionRetryTimerRef.current);
      completionRetryTimerRef.current = null;
    }

    if (room) {
      try {
        await room.disconnect();
        console.log("LiveKit room disconnected successfully.");
      } catch (disconnectError) {
        console.error("LiveKit disconnect error:", disconnectError);
      }
    }

    audioElementsRef.current.forEach((element) => {
      element.pause();
      element.srcObject = null;
      element.remove();
    });

    audioElementsRef.current = [];

    setConnected(false);
    setConnecting(false);
    setAgentConnected(false);
    setAgentSpeaking(false);
    setMicEnabled(false);

    deadlineRef.current = null;
    interviewStartedRef.current = false;
    expiryHandledRef.current = false;
  };

  const loadInterviewQuestions = async (): Promise<InterviewQuestion[]> => {
    if (!sessionId) {
      throw new Error("Interview session ID is missing.");
    }

    const response = await fetch(
      `${API_URL}/api/questions/session/${encodeURIComponent(sessionId)}`,
      {
        method: "GET",
        headers: {
          ...getAuthHeaders(),
        },
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errorText = await response.text();

      console.error("Question API failed:", {
        status: response.status,
        response: errorText,
        sessionId,
      });

      throw new Error(`Question API failed (${response.status}): ${errorText}`);
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error("Invalid questions response from backend.");
    }

    const validQuestions: InterviewQuestion[] = data.map((question: any) => ({
      id: Number(question.id),
      questionNumber: Number(question.questionNumber),
      questionText: question.questionText,
    }));

    if (
      validQuestions.some(
        (question) =>
          !Number.isInteger(question.id) ||
          !Number.isInteger(question.questionNumber) ||
          !question.questionText?.trim(),
      )
    ) {
      throw new Error("The backend returned invalid interview question data.");
    }

    return validQuestions;
  };

  // Load interview configuration and questions.
  useEffect(() => {
    const loadInterviewConfiguration = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const currentSessionId = params.get("sessionId");

        if (!currentSessionId) {
          throw new Error("Interview session ID is missing.");
        }

        setSessionId(currentSessionId);

        // Load saved interview configuration.
        const response = await fetch(`${API_URL}/api/interviews`, {
          method: "GET",
          headers: {
            ...getAuthHeaders(),
          },
        });

        if (!response.ok) {
          throw new Error("Unable to load interview configuration.");
        }

        const sessions = await response.json();

        const interview = sessions.find(
          (session: { id: number; durationMinutes: number; status?: string }) =>
            String(session.id) === currentSessionId,
        );

        if (!interview) {
          throw new Error("Interview session not found.");
        }

        // Previously completed interview: do not allow another attempt.
        if (interview.status?.toUpperCase() === "COMPLETED") {
          setInterviewCompleted(true);
          return;
        }

        const selectedDuration = Number(interview.durationMinutes);
        const selectedQuestionCount = Number(interview.questionCount);

        if (![5, 10, 15].includes(selectedQuestionCount)) {
          throw new Error("Invalid interview question count.");
        }

        expectedQuestionCountRef.current = selectedQuestionCount;

        if (!ALLOWED_DURATIONS.includes(selectedDuration)) {
          throw new Error("Invalid interview duration.");
        }

        durationRef.current = selectedDuration;

        setDurationMinutes(selectedDuration);
        setRemainingSeconds(selectedDuration * 60);

        // Actual questions are generated and registered by the LiveKit Agent
        // during the interview. Start with an empty list.
        setQuestions([]);
        setCurrentQuestionIndex(0);

        console.log("Interview configuration loaded:", {
          sessionId: currentSessionId,
          durationMinutes: selectedDuration,
          questionCount: 0,
        });
      } catch (err) {
        console.error("Configuration loading error:", err);

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load interview configuration.",
        );
      } finally {
        setSessionLoading(false);
      }
    };

    void loadInterviewConfiguration();
  }, []);

  // Submit one actual main-question answer using only candidate final transcript segments
  // collected after that question was registered. A question is submitted once.
  const submitAnswerForQuestion = async (
    question: InterviewQuestion,
    endIndex?: number,
  ): Promise<boolean> => {
    if (
      submittedQuestionIdsRef.current.has(question.id) ||
      answerSubmissionLocksRef.current.has(question.id)
    ) {
      return submittedQuestionIdsRef.current.has(question.id);
    }

    const transcriptSnapshot = transcriptRef.current;
    const startIndex = answerStartIndexRef.current[question.id] ?? 0;
    const boundedEnd = endIndex ?? transcriptSnapshot.length;

    const candidateSegments = transcriptSnapshot
      .slice(startIndex, boundedEnd)
      .filter(
        (message) =>
          message.speaker === "You" && message.final && message.text.trim(),
      );

    const answerText = candidateSegments
      .map((message) => message.text.trim())
      .join(" ");

    if (!sessionId) {
      console.error("Cannot submit answer: session ID is missing.");
      return false;
    }

    if (!answerText) {
      console.warn("Candidate did not submit an answer.", {
        questionNumber: question.questionNumber,
      });
      return true; // Unanswered questions remain unattempted.
    }

    answerSubmissionLocksRef.current.add(question.id);
    setSubmittingAnswer(true);
    setAnswerMessage(
      `Automatically evaluating answer ${question.questionNumber}...`,
    );

    try {
      const response = await fetch(
        `${API_URL}/api/questions/${question.id}/answer`,
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ answerText }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          errorText || `Unable to evaluate answer ${question.questionNumber}.`,
        );
      }

      const evaluation = await response.json();

      submittedQuestionIdsRef.current.add(question.id);

      setAnswerMessage(
        `Question ${question.questionNumber} saved and evaluated (${evaluation.score}/100).`,
      );

      console.log("Automatic answer evaluation saved:", {
        questionId: question.id,
        questionNumber: question.questionNumber,
        evaluation,
      });

      setCurrentQuestionIndex((previous) => {
        const nextIndex = Math.max(previous, question.questionNumber);
        currentQuestionIndexRef.current = nextIndex;
        return nextIndex;
      });

      return true;
    } catch (err) {
      console.error("Automatic answer submission failed:", err);

      setAnswerMessage(
        err instanceof Error
          ? err.message
          : "Automatic answer submission failed.",
      );

      return false;
    } finally {
      answerSubmissionLocksRef.current.delete(question.id);
      setSubmittingAnswer(false);
    }
  };

  // When the Agent registers the next main question, the previous main-question
  // discussion is complete (including any follow-ups). Save it automatically.

  useEffect(() => {
    if (!connected || !sessionId) return;

    let cancelled = false;

    const refreshQuestions = async () => {
      // Prevent another poll from changing transcript boundaries
      // while the previous poll is still processing.
      if (refreshInFlightRef.current) return;

      refreshInFlightRef.current = true;

      try {
        const actualQuestions = await loadInterviewQuestions();

        if (cancelled) return;

        const previous = questionsRef.current;
        const previousIds = new Set(previous.map((q) => q.id));

        // Update the ref immediately so another poll cannot process
        // the same newly registered questions.
        questionsRef.current = actualQuestions;
        setQuestions(actualQuestions);
        // If the AI finished speaking before the final question
        // appeared in the polling response, complete it now.
        const expectedCount = expectedQuestionCountRef.current;

        if (
          agentFinishedRef.current &&
          expectedCount !== null &&
          actualQuestions.length >= expectedCount
        ) {
          console.log("All questions registered. Completing interview.");

          void completeInterview();
          return;
        }

        for (const newQuestion of actualQuestions) {
          if (previousIds.has(newQuestion.id)) continue;

          // Record the boundary only once for this question.
          if (answerStartIndexRef.current[newQuestion.id] === undefined) {
            answerStartIndexRef.current[newQuestion.id] =
              transcriptRef.current.length;
          }

          const questionIndex = actualQuestions.findIndex(
            (q) => q.id === newQuestion.id,
          );

          // A newly registered question means the preceding
          // main question's discussion has ended.
          if (questionIndex > 0) {
            const precedingQuestion = actualQuestions[questionIndex - 1];
            const boundary = answerStartIndexRef.current[newQuestion.id];

            await submitAnswerForQuestion(precedingQuestion, boundary);
          }
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Unable to refresh actual questions:", err);
        }
      } finally {
        refreshInFlightRef.current = false;
      }
    };

    void refreshQuestions();

    const interval = window.setInterval(() => void refreshQuestions(), 1500);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [connected, sessionId]);

  // Flush the last main question when the candidate ends the interview or the timer expires.

  const waitForTranscriptToSettle = async () => {
    let previousLength = -1;
    let stableChecks = 0;

    // Wait for up to 4 seconds for the final transcription segments.
    for (let i = 0; i < 16; i++) {
      await new Promise((resolve) => window.setTimeout(resolve, 250));

      const currentLength = transcriptRef.current.length;

      if (currentLength === previousLength) {
        stableChecks++;
      } else {
        stableChecks = 0;
        previousLength = currentLength;
      }

      // 3 consecutive unchanged checks = transcript has settled.
      if (stableChecks >= 3) break;
    }
  };

  const submitFinalAnswer = async (): Promise<boolean> => {
    await waitForTranscriptToSettle();

    const currentQuestions = [...questionsRef.current];

    if (!currentQuestions.length) {
      console.warn("No registered interview questions to submit.");
      return false;
    }

    let allSubmitted = true;

    for (let i = 0; i < currentQuestions.length; i++) {
      const question = currentQuestions[i];

      if (submittedQuestionIdsRef.current.has(question.id)) {
        continue;
      }

      const nextQuestion = currentQuestions[i + 1];

      const endIndex = nextQuestion
        ? answerStartIndexRef.current[nextQuestion.id]
        : undefined;

      const saved = await submitAnswerForQuestion(question, endIndex);

      if (!saved) {
        allSubmitted = false;
      }
    }

    return allSubmitted;
  };

  const completeInterview = async () => {
    if (
      !sessionId ||
      completingRef.current ||
      completionStartedRef.current ||
      interviewCompleted
    ) {
      return;
    }

    completingRef.current = true;
    completionStartedRef.current = true;

    try {
      setError("");

      console.log("========== INTERVIEW COMPLETION STARTED ==========");

      // Wait for the final transcript and submit pending answers.
      const allAnswersSaved = await submitFinalAnswer();

      if (!allAnswersSaved) {
        throw new Error(
          "Some answers could not be saved. Please check your connection.",
        );
      }

      console.log("All available answers submitted successfully.");

      const response = await fetch(
        `${API_URL}/api/livekit/sessions/${encodeURIComponent(sessionId)}/complete`,
        {
          method: "PATCH",
          headers: {
            ...getAuthHeaders(),
          },
        },
      );

      if (!response.ok) {
        const errorText = await response.text();

        throw new Error(errorText || "Unable to mark interview as completed.");
      }

      console.log("Backend interview status updated successfully.");

      completionRetryCountRef.current = 0;

      await disconnectFromInterview();

      setInterviewCompleted(true);

      console.log("Interview completed and disconnected successfully.");
    } catch (err) {
      console.error("Interview completion error:", err);

      completionStartedRef.current = false;

      setError(
        err instanceof Error ? err.message : "Unable to complete interview.",
      );

      // Retry temporary completion failures up to three times.
      if (
        connected &&
        completionRetryCountRef.current < 3 &&
        completionRetryTimerRef.current === null
      ) {
        completionRetryCountRef.current += 1;

        console.warn(
          `Retrying interview completion: ${completionRetryCountRef.current}/3`,
        );

        completionRetryTimerRef.current = window.setTimeout(() => {
          completionRetryTimerRef.current = null;
          void completeInterview();
        }, 2000);
      }
    } finally {
      completingRef.current = false;
    }
  };
  // Countdown uses an absolute deadline to prevent timer drift.
  useEffect(() => {
    if (!connected || !startedAt || deadlineRef.current === null) {
      return;
    }

    const updateTimer = () => {
      const deadline = deadlineRef.current;

      if (deadline === null) return;

      const difference = Math.max(0, deadline - Date.now());
      const secondsLeft = Math.ceil(difference / 1000);

      setRemainingSeconds(secondsLeft);

      if (secondsLeft === 0 && !expiryHandledRef.current) {
        expiryHandledRef.current = true;

        void completeInterview();
      }
    };

    updateTimer();

    const timer = window.setInterval(updateTimer, 250);

    return () => window.clearInterval(timer);
  }, [connected, startedAt]);

  // Connect to LiveKit.
  const connectToInterview = async () => {
    if (connectingRef.current || roomRef.current || interviewCompleted) return;

    if (sessionLoading) {
      setError("Please wait while your interview is loading.");
      return;
    }

    connectingRef.current = true;

    completionRetryCountRef.current = 0;
    completionStartedRef.current = false;
    agentFinishedRef.current = false;
    agentClosingTextRef.current = "";

    if (completionRetryTimerRef.current !== null) {
      window.clearTimeout(completionRetryTimerRef.current);
      completionRetryTimerRef.current = null;
    }

    try {
      setConnecting(true);
      setError("");
      setTranscript([]);
      transcriptRef.current = [];
      questionsRef.current = [];
      answerStartIndexRef.current = {};
      submittedQuestionIdsRef.current = new Set();
      answerSubmissionLocksRef.current = new Set();
      currentQuestionIndexRef.current = 0;

      setAnswerMessage("");
      setCurrentQuestionIndex(0);

      // Reset the previous interview state.
      interviewStartedRef.current = false;
      deadlineRef.current = null;
      expiryHandledRef.current = false;

      setStartedAt(null);

      if (!sessionId) {
        throw new Error("Interview session ID is missing.");
      }

      // Do not require prepared questions before connecting. Gemini Live
      // generates the main questions and registers them during the interview.
      setQuestions([]);
      questionsRef.current = [];
      currentQuestionIndexRef.current = 0;
      setCurrentQuestionIndex(0);

      // Get the LiveKit token from Spring Boot.
      const response = await fetch(
        `${API_URL}/api/livekit/token?interviewSessionId=${encodeURIComponent(
          sessionId,
        )}`,
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(),
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Unable to create interview room.");
      }

      const data = await response.json();

      const selectedDuration = Number(data.durationMinutes);

      if (
        !Number.isInteger(selectedDuration) ||
        !ALLOWED_DURATIONS.includes(selectedDuration)
      ) {
        throw new Error(
          `Invalid interview duration received from backend: ${data.durationMinutes}`,
        );
      }

      if (!data.serverUrl || !data.token) {
        throw new Error("LiveKit server URL or token is missing.");
      }

      durationRef.current = selectedDuration;

      setDurationMinutes(selectedDuration);
      setRemainingSeconds(selectedDuration * 60);

      console.log("========== INTERVIEW CONFIGURATION ==========");
      console.log("Session ID:", sessionId);
      console.log("Selected duration:", selectedDuration, "minutes");
      console.log("Initial countdown:", formatTime(selectedDuration * 60));
      console.log("=============================================");

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,

        audioCaptureDefaults: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      roomRef.current = room;

      // Handle subscribed audio tracks.
      room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind === Track.Kind.Audio) {
          const audioElement = track.attach();

          audioElement.autoplay = true;
          audioElement.setAttribute("playsinline", "true");

          document.body.appendChild(audioElement);
          audioElementsRef.current.push(audioElement);
        }

        if (participant.identity.startsWith("agent-")) {
          setAgentConnected(true);
        }
      });

      // Remove unsubscribed audio tracks.
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((element) => {
          element.pause();
          element.srcObject = null;
          element.remove();

          audioElementsRef.current = audioElementsRef.current.filter(
            (item) => item !== element,
          );
        });
      });

      room.on(RoomEvent.ParticipantConnected, (participant) => {
        if (participant.identity.startsWith("agent-")) {
          setAgentConnected(true);
        }
      });

      room.on(RoomEvent.ParticipantDisconnected, (participant) => {
        if (participant.identity.startsWith("agent-")) {
          setAgentConnected(false);
          setAgentSpeaking(false);
        }
      });

      // Start timer when the AI interviewer first speaks.
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const interviewer = speakers.find((participant) =>
          participant.identity.startsWith("agent-"),
        );

        const isSpeaking = Boolean(interviewer);

        setAgentSpeaking(isSpeaking);

        if (isSpeaking && !interviewStartedRef.current) {
          startInterviewClock();
        }
      });

      // Handle LiveKit transcription streams.
      room.registerTextStreamHandler(
        "lk.transcription",
        async (reader, participantInfo) => {
          try {
            const message = await reader.readAll();

            if (room.state !== "connected") return;

            const attributes = reader.info.attributes ?? {};

            const segmentId =
              attributes["lk.segment_id"] ||
              `${participantInfo.identity}-${Date.now()}`;

            const isFinal = attributes["lk.transcription_final"] === "true";

            const isTranscription = Boolean(
              attributes["lk.transcribed_track_id"],
            );

            if (!isTranscription || !message.trim()) return;

            const isCandidate =
              participantInfo.identity === room.localParticipant.identity;

            const speaker = isCandidate ? "You" : "AI Interviewer";

            // Detect the AI interviewer's closing message.
            // Accumulate final transcript segments because LiveKit may split
            // one sentence into multiple segments.

            if (!isCandidate && isFinal) {
              agentClosingTextRef.current = (
                agentClosingTextRef.current +
                " " +
                message
              )
                .toLowerCase()
                .replace(/[.,!?;:]/g, " ")
                .replace(/\s+/g, " ")
                .trim()
                .slice(-1500);

              const closingPatterns = [
                /that completes all the main questions for this interview/,
                /that concludes all the main questions/,
                /this completes all the main questions/,
              ];

              const closingDetected = closingPatterns.some((pattern) =>
                pattern.test(agentClosingTextRef.current),
              );

              if (closingDetected && !agentFinishedRef.current) {
                console.log(
                  "AI closing message detected. Preparing to complete interview.",
                );

                agentFinishedRef.current = true;

                const expectedCount = expectedQuestionCountRef.current;
                const registeredCount = questionsRef.current.length;

                if (
                  expectedCount !== null &&
                  registeredCount >= expectedCount
                ) {
                  console.log(
                    "All expected questions registered. Completing interview.",
                  );

                  void completeInterview();
                } else {
                  console.log(
                    "Waiting for all questions to appear in backend.",
                    {
                      expectedCount,
                      registeredCount,
                    },
                  );
                }
              }
            }

            setTranscript((previous) => {
              const existingIndex = previous.findIndex(
                (item) => item.id === segmentId,
              );

              const updatedMessage: TranscriptMessage = {
                id: segmentId,
                speaker,
                text: message,
                final: isFinal,
              };

              if (existingIndex === -1) {
                const next = [...previous, updatedMessage];
                transcriptRef.current = next;
                return next;
              }

              const updated = [...previous];
              updated[existingIndex] = updatedMessage;
              transcriptRef.current = updated;

              return updated;
            });
          } catch (streamError) {
            if (room.state !== "connected") return;

            console.error("Transcript stream error:", streamError);
          }
        },
      );

      room.on(RoomEvent.Disconnected, (reason) => {
        if (reason === DisconnectReason.CLIENT_INITIATED) {
          console.info("Interview room disconnected successfully.");
        } else {
          console.warn("LiveKit room disconnected unexpectedly:", reason);
        }

        if (roomRef.current === room) {
          roomRef.current = null;
        }

        connectingRef.current = false;

        setConnected(false);
        setConnecting(false);
        setAgentConnected(false);
        setAgentSpeaking(false);
        setMicEnabled(false);
      });

      await room.connect(data.serverUrl, data.token);

      await room.localParticipant.setMicrophoneEnabled(true);

      setMicEnabled(true);
      setConnected(true);

      const existingAgent = Array.from(room.remoteParticipants.values()).some(
        (participant) => participant.identity.startsWith("agent-"),
      );

      setAgentConnected(existingAgent);

      console.log("LiveKit connected. Waiting for AI interviewer to speak.");
    } catch (err) {
      console.error("Interview connection error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while connecting.",
      );

      await disconnectFromInterview();
    } finally {
      connectingRef.current = false;
      setConnecting(false);
    }
  };

  // Toggle microphone.
  const toggleMicrophone = async () => {
    const room = roomRef.current;

    if (!room || !connected) return;

    const nextState = !micEnabled;

    await room.localParticipant.setMicrophoneEnabled(nextState);
    setMicEnabled(nextState);
  };

  // Cleanup on component unmount.
  useEffect(() => {
    return () => {
      roomRef.current?.disconnect();

      audioElementsRef.current.forEach((element) => {
        element.pause();
        element.srcObject = null;
        element.remove();
      });

      audioElementsRef.current = [];
      deadlineRef.current = null;
    };
  }, []);

  const interviewerStatus = !connected
    ? "Waiting for session"
    : !agentConnected
      ? "Connecting interviewer..."
      : !startedAt
        ? "Preparing interview..."
        : agentSpeaking
          ? "Speaking"
          : "Connected";

  const avatarState = agentSpeaking
    ? "speaking"
    : connected && agentConnected
      ? "listening"
      : "idle";

  const allQuestionsSubmitted =
    questions.length > 0 && currentQuestionIndex >= questions.length;

  // Interview completion screen.
  if (interviewCompleted) {
    return (
      <main className="interview-page">
        <header className="interview-header">
          <div className="brand">
            <div className="brand-logo">IQ</div>
            <div>
              <h1>InterviewIQ</h1>
              <p>AI Interview Room</p>
            </div>
          </div>
        </header>

        <section className="interview-content">
          <div className="completion-card">
            <div className="completion-icon">✓</div>

            <p className="eyebrow">INTERVIEW FINISHED</p>

            <h1>Interview Completed!</h1>

            <p>
              Your interview has ended. Your answers were submitted for
              evaluation. You can now review your report or return to your
              dashboard.
            </p>

            <div className="completion-actions">
              <a href="/reports" className="connect-button">
                View Your Report
              </a>

              <a href="/" className="end-button">
                Back to Dashboard
              </a>
            </div>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="interview-page">
      <header className="interview-header">
        <div className="brand">
          <div className="brand-logo">IQ</div>
          <div>
            <h1>InterviewIQ</h1>
            <p>AI Interview Room</p>
          </div>
        </div>

        {/* Timer - no redundant LIVE label */}
        <div className="session-info">
          <span
            className={`session-timer ${
              agentConnected && startedAt ? "timer-active" : "timer-waiting"
            }`}
          >
            {formatTime(remainingSeconds)}
          </span>
        </div>
      </header>

      <section className="interview-content">
        <div className="room-heading">
          <div>
            <p className="eyebrow">LIVE INTERVIEW SESSION</p>
            <h2>Your technical interview</h2>
            <p className="room-description">
              Communicate naturally. Take your time and explain your thought
              process clearly.
            </p>
          </div>

          {/* Start button changes to LIVE after interview starts */}
          <div className="heading-action">
            {connected && agentConnected && startedAt ? (
              <span className="interviewer-live-pill is-live">
                <span className="pill-dot" />
                LIVE
              </span>
            ) : connected || connecting ? (
              <span className="interviewer-live-pill is-waiting">
                <span className="pill-dot" />
                CONNECTING
              </span>
            ) : (
              <button
                className="connect-button heading-start-button"
                onClick={connectToInterview}
                disabled={connecting || sessionLoading || interviewCompleted}
              >
                {sessionLoading
                  ? "Loading Interview..."
                  : connecting
                    ? "Connecting..."
                    : "Start Interview"}
              </button>
            )}
          </div>
        </div>

        <div className="interview-timing">
          <div className="timing-item">
            <span className="timing-label">INTERVIEW STARTED</span>
            <strong>
              {startedAt
                ? formatInterviewDate(startedAt)
                : "Waiting for interviewer"}
            </strong>
          </div>

          <div className="timing-item">
            <span className="timing-label">TIME ALLOWED</span>
            <strong>
              {sessionLoading
                ? "Loading..."
                : durationMinutes !== null
                  ? `${durationMinutes} minutes`
                  : "--"}
            </strong>
          </div>

          <div className="timing-item">
            <span className="timing-label">TIME REMAINING</span>
            <strong
              className={
                remainingSeconds <= 60 && startedAt ? "time-warning" : ""
              }
            >
              {formatTime(remainingSeconds)}
            </strong>
          </div>
        </div>

        <div className="timer-progress">
          <div
            className="timer-progress-fill"
            style={{
              width: startedAt ? `${progressPercentage}%` : "100%",
            }}
          />
        </div>

        <div className="room-grid">
          <section className="participants-panel">
            <div className="participant-card interviewer-card">
              <div className={`human-avatar ${avatarState}`}>
                <div className="avatar-background-glow" />

                <Image
                  src="/interviewer-avatar.jpg"
                  alt="AI Technical Interviewer"
                  fill
                  priority
                  sizes="220px"
                  className="interviewer-photo"
                />

                <span className="avatar-speaking-ring" />
              </div>

              <div className="interviewer-name-row">
                <h3>AI Interviewer</h3>
              </div>

              <p className={`interviewer-status ${avatarState}`}>
                <span className="avatar-status-dot" />
                {interviewerStatus}
              </p>

              <span className="participant-tag">AI TECHNICAL INTERVIEWER</span>
            </div>

            <div className="participant-card candidate-card">
              <div className="avatar candidate-avatar">
                <span>YOU</span>
              </div>

              <h3>Candidate</h3>

              <p>
                {connected
                  ? micEnabled
                    ? "Microphone enabled"
                    : "Microphone muted"
                  : "You"}
              </p>

              <span className="participant-tag">CANDIDATE</span>
            </div>

            {/* Answer submission panel */}
            <div className="answer-submission-panel">
              <div className="answer-progress">
                <span>
                  Question{" "}
                  {questions.length > 0
                    ? Math.min(currentQuestionIndex + 1, questions.length)
                    : 0}
                  {" / "}
                  {questions.length}
                </span>
              </div>

              {sessionLoading ? (
                <p>Loading interview questions...</p>
              ) : allQuestionsSubmitted ? (
                <div>
                  <h3>All Questions Submitted!</h3>
                  <p>
                    Your answers have been evaluated and saved. You can view
                    your interview report.
                  </p>

                  <a href="/reports" className="view-reports-btn">
                    View My Reports
                  </a>
                </div>
              ) : currentQuestion ? (
                <>
                  <h3>Automatic Answer Evaluation</h3>
                  <p>
                    Your spoken answer, including follow-up discussion, is
                    automatically submitted for evaluation when the interviewer
                    moves to the next main question. The final answer is saved
                    when you end the interview or the timer expires.
                  </p>

                  {submittingAnswer && <p>Evaluating your answer...</p>}
                </>
              ) : (
                <p>
                  Waiting for the AI interviewer to generate the first main
                  question...
                </p>
              )}

              {answerMessage && (
                <p className="answer-status-message" aria-live="polite">
                  {answerMessage}
                </p>
              )}
            </div>

            <div className="controls-panel">
              {connected ? (
                <>
                  <button
                    className={`mic-button ${!micEnabled ? "muted" : ""}`}
                    onClick={toggleMicrophone}
                    title={micEnabled ? "Mute microphone" : "Unmute microphone"}
                  >
                    {micEnabled ? "🎙" : "🔇"}
                    {micEnabled ? "Mute" : "Unmute"}
                  </button>

                  <button
                    className="end-button"
                    onClick={completeInterview}
                    disabled={completingRef.current}
                  >
                    End Interview
                  </button>
                </>
              ) : (
                <p className="control-waiting-note">
                  Microphone and session controls will appear once you join the
                  interview.
                </p>
              )}
            </div>

            {error && <p className="error-message">{error}</p>}

            <p className="privacy-note">
              The interview countdown begins when the AI interviewer starts
              speaking.
            </p>
          </section>

          <section className="transcript-panel">
            <div className="transcript-header">
              <div>
                <h3>Live Transcript</h3>
                <p>Your conversation appears here</p>
              </div>

              <span className="transcript-live">
                {connected ? "CONNECTED" : "READY"}
              </span>
            </div>

            <div className="transcript-body">
              {!connected && transcript.length === 0 ? (
                <div className="empty-transcript">
                  <div className="transcript-icon">☰</div>
                  <h4>Your conversation will appear here</h4>
                  <p>
                    Start the interview to see the interviewer's questions and
                    your spoken answers.
                  </p>
                </div>
              ) : transcript.length === 0 ? (
                <div className="empty-transcript">
                  <div className="transcript-icon">...</div>
                  <h4>Waiting for conversation</h4>
                  <p>
                    The transcript will update as you and the interviewer speak.
                  </p>
                </div>
              ) : (
                transcript.map((message) => (
                  <article
                    key={message.id}
                    className={`transcript-message ${
                      message.speaker === "You"
                        ? "candidate-message"
                        : "ai-message"
                    }`}
                  >
                    <div className="message-meta">
                      <strong>{message.speaker}</strong>
                      {!message.final && <span>Typing...</span>}
                    </div>

                    <p>{message.text}</p>
                  </article>
                ))
              )}
            </div>

            <div className="transcript-footer">
              <span>Powered by LiveKit</span>
              <span>Real-time conversation</span>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}
