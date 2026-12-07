
"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Room, RoomEvent, Track } from "livekit-client";
import { getAuthHeaders } from "../../../lib/auth";
import Image from "next/image";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

interface LiveKitTokenResponse {
  serverUrl: string;
  token: string;
  roomName: string;
  identity: string;
  durationMinutes: number;
}

async function getResponseData(response: Response) {
  const text = await response.text();

  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new Error("The server returned an invalid response.");
  }
}

function ProjectInterviewContent() {
  const params = useParams<{ sessionId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();

  const sessionId = params.sessionId;

  const roomRef = useRef<Room | null>(null);

  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [candidateSpeaking, setCandidateSpeaking] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");
  const [started, setStarted] = useState(false);

  const questionNumber = Number(searchParams.get("number")) || 1;
  const totalQuestions = Number(searchParams.get("total")) || 8;

  // Validate session ID.
  useEffect(() => {
    if (!sessionId || !/^\d+$/.test(sessionId)) {
      setError("Invalid interview session ID.");
    }
  }, [sessionId]);

  // Disconnect LiveKit when the page is closed or unmounted.
  useEffect(() => {
    return () => {
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, []);

  async function startVoiceInterview() {
    if (!sessionId || connecting || connected) return;

    setConnecting(true);
    setError("");

    let room: Room | null = null;

    try {
      // Request a LiveKit token for this Project Coach session.
      const tokenResponse = await fetch(
        `${API_URL}/api/project-coach/interview/${sessionId}/livekit-token`,
        {
          method: "POST",
          headers: getAuthHeaders(),
        }
      );

      const tokenData: LiveKitTokenResponse =
        await getResponseData(tokenResponse);

      if (!tokenResponse.ok) {
        throw new Error(
          (tokenData as any).message ||
            (tokenData as any).error ||
            "Unable to create voice interview session."
        );
      }

      if (!tokenData.serverUrl || !tokenData.token) {
        throw new Error("LiveKit did not return valid connection details.");
      }

      room = new Room({
        adaptiveStream: true,
        dynacast: true,
      });

      roomRef.current = room;

      // Play the AI interviewer's audio.
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio) {
          const audioElement = track.attach();

          audioElement.autoplay = true;
          audioElement.setAttribute("playsinline", "true");

          document.body.appendChild(audioElement);

          audioElement.play().catch(() => {
            setError(
              "Audio playback was blocked. Check your browser's audio permissions."
            );
          });
        }
      });

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((element) => element.remove());
      });

      // Detect whether the candidate or AI interviewer is speaking.
      room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
        const localIdentity = room!.localParticipant.identity;

        setCandidateSpeaking(
          speakers.some((speaker) => speaker.identity === localIdentity)
        );

        setAiSpeaking(
          speakers.some((speaker) => speaker.identity !== localIdentity)
        );
      });

      room.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setMicEnabled(false);
        setAiSpeaking(false);
        setCandidateSpeaking(false);
      });

      await room.connect(tokenData.serverUrl, tokenData.token);

      // Enable candidate microphone.
      await room.localParticipant.setMicrophoneEnabled(true);

      setMicEnabled(true);
      setConnected(true);
      setStarted(true);
    } catch (err) {
      room?.disconnect();

      if (roomRef.current === room) {
        roomRef.current = null;
      }

      setConnected(false);
      setMicEnabled(false);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to start the voice interview."
      );
    } finally {
      setConnecting(false);
    }
  }

  async function toggleMicrophone() {
    const room = roomRef.current;

    if (!room || !connected) return;

    try {
      const nextState = !micEnabled;

      await room.localParticipant.setMicrophoneEnabled(nextState);
      setMicEnabled(nextState);
    } catch {
      setError("Unable to change microphone settings.");
    }
  }

  async function finishInterview() {
    if (!sessionId || finishing) return;

    setFinishing(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/project-coach/interview/${sessionId}/finish`,
        {
          method: "POST",
          headers: getAuthHeaders(),
        }
      );

      const data = await getResponseData(response);

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            "Unable to generate your interview report."
        );
      }

      roomRef.current?.disconnect();
      roomRef.current = null;

      router.replace(`/project-coach/report/${sessionId}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to finish the interview."
      );
    } finally {
      setFinishing(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#080d19] px-5 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <button
          onClick={() => router.push("/project-coach")}
          disabled={connecting || finishing}
          className="mb-8 text-sm text-gray-400 transition hover:text-white disabled:opacity-50"
        >
          ← Back to Project Coach
        </button>

        <div className="mb-8 text-center">
          <p className="text-sm font-medium text-indigo-400">
            INTERVIEWIQ / PROJECT INTERVIEW COACH
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            Voice Interview Room
          </h1>

          <p className="mt-3 text-gray-400">
            Explain your project naturally. Your AI interviewer will listen,
            evaluate your answers, and ask the next question.
          </p>
        </div>

        {/* Interview Progress */}
        <div className="mb-8 rounded-xl border border-white/10 bg-white/[0.04] p-5">
          <div className="mb-3 flex justify-between text-sm">
            <span className="text-gray-400">Interview progress</span>
            <span className="text-indigo-300">
              Question {questionNumber} of {totalQuestions}
            </span>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{
                width: `${Math.min(
                  100,
                  (questionNumber / totalQuestions) * 100
                )}%`,
              }}
            />
          </div>
        </div>

        {/* Connection Status */}
        <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center">
          <div
            className={`mx-auto h-36 w-36 overflow-hidden rounded-full border-2 border-indigo-400/40 shadow-lg shadow-indigo-500/20 ${
              aiSpeaking ? "animate-pulse" : ""
            }`}
          >
            <Image
              src="/interviewer-avatar.jpg"
              alt="AI Interviewer"
              width={144}
              height={144}
              priority
              className="h-full w-full object-cover"
            />
          </div>

          <h2 className="mt-6 text-xl font-semibold">
            AI Project Interviewer
          </h2>

          <p className="mt-2 text-sm text-gray-400">
            {connecting
              ? "Connecting to your interview room..."
              : !connected
                ? "Your AI interviewer is ready."
                : aiSpeaking
                  ? "AI interviewer is speaking..."
                  : candidateSpeaking
                    ? "Listening to your answer..."
                    : "Connected. Speak naturally when you're ready."}
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-gray-300">
              {connected ? "● Connected" : "○ Not connected"}
            </span>

            <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs text-gray-300">
              {micEnabled ? "🎙 Microphone On" : "Microphone Off"}
            </span>
          </div>

          {!started ? (
            <button
              onClick={startVoiceInterview}
              disabled={connecting || !sessionId || !/^\d+$/.test(sessionId)}
              className="mt-8 w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {connecting ? "Connecting..." : "Start Voice Interview"}
            </button>
          ) : (
            <>
              <button
                onClick={toggleMicrophone}
                disabled={!connected || finishing}
                className={`mt-8 w-full rounded-lg px-5 py-3 font-semibold transition disabled:opacity-50 ${
                  micEnabled
                    ? "border border-white/20 bg-white/10 hover:bg-white/15"
                    : "bg-indigo-600 hover:bg-indigo-500"
                }`}
              >
                {micEnabled ? "Mute Microphone" : "Enable Microphone"}
              </button>

              <button
                onClick={finishInterview}
                disabled={finishing}
                className="mt-3 w-full rounded-lg border border-red-500/30 bg-red-500/10 px-5 py-3 font-semibold text-red-300 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {finishing
                  ? "Generating Report..."
                  : "End Interview & Generate Report"}
              </button>
            </>
          )}

          <p className="mt-5 text-xs leading-6 text-gray-500">
            Allow microphone access when your browser asks. Answer each
            question verbally. Keep your microphone enabled while speaking.
          </p>
        </section>

        {error && (
          <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
            {error}
          </div>
        )}

        <p className="mt-6 text-center text-xs text-gray-500">
          InterviewIQ — Understand. Explain. Improve. Succeed.
        </p>
      </div>
    </main>
  );
}

export default function ProjectInterviewPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#080d19] text-white">
          <p className="text-gray-400">Loading interview room...</p>
        </main>
      }
    >
      <ProjectInterviewContent />
    </Suspense>
  );
}
