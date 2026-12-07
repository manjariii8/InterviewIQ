
"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Room, RoomEvent, Track } from "livekit-client";
import { getAuthHeaders } from "../../../lib/auth";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

export default function ProjectCoachVoiceRoom() {
  const params = useParams();
  const router = useRouter();

  const sessionId = params.sessionId as string;

  const roomRef = useRef<Room | null>(null);

  const [status, setStatus] = useState("Connecting...");
  const [connected, setConnected] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [userSpeaking, setUserSpeaking] = useState(false);
  const [micEnabled, setMicEnabled] = useState(true);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sessionId) return;

    let cancelled = false;
    let currentRoom: Room | null = null;

    async function connectToInterview() {
      try {
        setStatus("Preparing your interview...");

        const tokenResponse = await fetch(
          `${API_URL}/api/project-coach/interview/${sessionId}/livekit-token`,
          {
            method: "POST",
            headers: {
              ...getAuthHeaders(),
            },
          }
        );

        if (!tokenResponse.ok) {
          throw new Error("Unable to create your interview connection.");
        }

        const data = await tokenResponse.json();

        if (!data.serverUrl || !data.token) {
          throw new Error("Invalid LiveKit token response.");
        }

        if (cancelled) return;

        const room = new Room({
          adaptiveStream: true,
          dynacast: true,
        });

        currentRoom = room;
        roomRef.current = room;

        room.on(
          RoomEvent.TrackSubscribed,
          (track, publication, participant) => {
            if (track.kind === Track.Kind.Audio) {
              const audioElement = track.attach();
              audioElement.autoplay = true;
              document.body.appendChild(audioElement);
            }
          }
        );

        room.on(RoomEvent.TrackUnsubscribed, (track) => {
          track.detach().forEach((element) => element.remove());
        });

        room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
          const localIdentity = room.localParticipant.identity;

          const remoteIsSpeaking = speakers.some(
            (participant) =>
              participant.identity !== localIdentity &&
              participant.isSpeaking
          );

          const localIsSpeaking = speakers.some(
            (participant) =>
              participant.identity === localIdentity &&
              participant.isSpeaking
          );

          setAiSpeaking(remoteIsSpeaking);
          setUserSpeaking(localIsSpeaking);
        });

        room.on(RoomEvent.Disconnected, () => {
          setConnected(false);
          setStatus("Disconnected");
        });

        setStatus("Connecting to AI interviewer...");

        await room.connect(data.serverUrl, data.token);

        if (cancelled) {
          await room.disconnect();
          return;
        }

        await room.localParticipant.setMicrophoneEnabled(true);

        if (cancelled) {
          await room.disconnect();
          return;
        }

        setMicEnabled(true);
        setConnected(true);
        setStatus("Connected");
      } catch (err) {
        if (cancelled) return;

        console.error("Project Coach connection error:", err);

        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while connecting."
        );

        setStatus("Connection failed");
      }
    }

    connectToInterview();

    return () => {
      cancelled = true;

      if (currentRoom) {
        currentRoom.removeAllListeners();
        currentRoom.disconnect();
      }

      roomRef.current = null;
    };
  }, [sessionId]);

  async function toggleMicrophone() {
    const room = roomRef.current;

    if (!room || !connected) return;

    try {
      const nextState = !micEnabled;

      await room.localParticipant.setMicrophoneEnabled(nextState);

      setMicEnabled(nextState);
    } catch (err) {
      console.error("Microphone error:", err);
      setError("Unable to change microphone settings.");
    }
  }

  async function endInterview() {
    if (ending) return;

    const confirmed = window.confirm(
      "Are you sure you want to end the interview and generate your report?"
    );

    if (!confirmed) return;

    setEnding(true);
    setError("");

    try {
      const response = await fetch(
        `${API_URL}/api/project-coach/interview/${sessionId}/finish`,
        {
          method: "POST",
          headers: {
            ...getAuthHeaders(),
          },
        }
      );

      if (!response.ok) {
        throw new Error("Unable to generate your interview report.");
      }

      roomRef.current?.disconnect();
      roomRef.current = null;

      router.push("/project-coach/history");
    } catch (err) {
      console.error("End interview error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to finish the interview."
      );

      setEnding(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-2xl">

        <div className="text-center mb-10">
          <p className="text-sm text-cyan-400 font-semibold tracking-widest uppercase">
            InterviewIQ · Project Coach
          </p>

          <h1 className="text-3xl font-bold mt-3">
            Project Interview
          </h1>

          <p className="text-slate-400 mt-2">
            Explain your project naturally. Your AI interviewer is listening.
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center">

          <div className="relative mx-auto mb-8 w-36 h-36 flex items-center justify-center">
            <div
              className={`absolute inset-0 rounded-full ${
                aiSpeaking
                  ? "bg-cyan-500/20 animate-ping"
                  : "bg-slate-800"
              }`}
            />

            <div
              className={`relative w-28 h-28 rounded-full flex items-center justify-center text-4xl ${
                aiSpeaking
                  ? "bg-cyan-500/20 border-2 border-cyan-400"
                  : "bg-slate-800 border border-slate-700"
              }`}
            >
              <span>🤖</span>
            </div>
          </div>

          <h2 className="text-xl font-semibold">
            AI Project Interviewer
          </h2>

          <p className="text-sm text-slate-400 mt-2">
            {aiSpeaking
              ? "AI interviewer is speaking..."
              : userSpeaking
              ? "Listening to your answer..."
              : connected
              ? "Your turn — speak your answer"
              : status}
          </p>

          <div className="mt-8 flex justify-center">
            <span
              className={`px-4 py-2 rounded-full text-sm ${
                connected
                  ? "bg-green-500/10 text-green-400"
                  : "bg-yellow-500/10 text-yellow-400"
              }`}
            >
              {connected ? "● Connected" : `● ${status}`}
            </span>
          </div>

          <div className="mt-10 flex flex-col sm:flex-row justify-center gap-4">

            <button
              onClick={toggleMicrophone}
              disabled={!connected || ending}
              className={`px-6 py-3 rounded-xl font-semibold transition disabled:opacity-50 ${
                micEnabled
                  ? "bg-slate-700 hover:bg-slate-600"
                  : "bg-red-600 hover:bg-red-500"
              }`}
            >
              {micEnabled ? "🎙️ Mute Microphone" : "🔇 Unmute Microphone"}
            </button>

            <button
              onClick={endInterview}
              disabled={!connected || ending}
              className="px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 font-semibold transition disabled:opacity-50"
            >
              {ending ? "Generating Report..." : "End Interview"}
            </button>

          </div>

          {error && (
            <p className="mt-6 text-sm text-red-400">
              {error}
            </p>
          )}

        </div>

        <p className="text-center text-xs text-slate-500 mt-6">
          Keep your microphone enabled and answer as you would in a real interview.
        </p>

      </div>
    </main>
  );
}
