"use client";

import { useRef, useState } from "react";
import { Room, RoomEvent, Track } from "livekit-client";
import { getAuthHeaders } from "../lib/auth";

const API_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

type LiveKitCredentials = {
  serverUrl: string;
  token: string;
  roomName: string;
  identity: string;
};

export default function LiveKitTestPage() {
  const roomRef = useRef<Room | null>(null);

  const [status, setStatus] = useState("Not connected");
  const [roomName, setRoomName] = useState("");
  const [identity, setIdentity] = useState("");
  const [error, setError] = useState("");

  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);

  async function connectToLiveKit() {
    setConnecting(true);
    setError("");

    let room: Room | null = null;

    try {
      // Step 1: Ask Spring Boot for a LiveKit token.
      const response = await fetch(`${API_URL}/api/livekit/token`, {
        method: "POST",
        headers: getAuthHeaders(),
      });

      if (response.status === 401) {
        throw new Error("Your login has expired. Please log in again.");
      }

      if (!response.ok) {
        throw new Error("Unable to generate LiveKit token.");
      }

      const credentials = (await response.json()) as LiveKitCredentials;

      // Step 2: Create a LiveKit room connection.
      room = new Room();
      // Automatically subscribe to audio published by the AI agent.
      room.on(RoomEvent.TrackSubscribed, (track, publication, participant) => {
        if (track.kind === Track.Kind.Audio) {
          const audioElement = track.attach();

          audioElement.autoplay = true;
          audioElement.setAttribute("playsinline", "true");

          document.body.appendChild(audioElement);

          console.log("Receiving audio from:", participant.identity);
        }
      });

      // Remove audio elements when a participant's track is removed.
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        track.detach().forEach((element) => element.remove());
      });

      room.on(RoomEvent.Connected, () => {
        setStatus("Connected to LiveKit");
      });

      room.on(RoomEvent.Disconnected, () => {
        setConnected(false);
        setStatus("Disconnected");
      });

      // Step 3: Connect the browser to LiveKit Cloud.
      await room.connect(credentials.serverUrl, credentials.token);

      // Step 4: Enable the student's microphone.
      await room.localParticipant.setMicrophoneEnabled(true);

      roomRef.current = room;

      setRoomName(credentials.roomName);
      setIdentity(credentials.identity);
      setConnected(true);
      setStatus("Connected – microphone enabled");
    } catch (err) {
      if (room) {
        await room.disconnect();
      }

      setStatus("Connection failed");

      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setConnecting(false);
    }
  }

  async function disconnectFromLiveKit() {
    if (roomRef.current) {
      await roomRef.current.disconnect();
      roomRef.current = null;
    }

    setConnected(false);
    setStatus("Disconnected");
    setRoomName("");
    setIdentity("");
  }

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-12 text-white">
      <div className="mx-auto max-w-2xl">
        <div className="mb-10 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-xl font-bold">
            IQ
          </div>

          <h1 className="mt-5 text-3xl font-bold">InterviewIQ</h1>

          <p className="mt-2 text-slate-400">LiveKit connection test</p>
        </div>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-7">
          <h2 className="text-xl font-semibold">
            Real-time interview connection
          </h2>

          <p className="mt-2 text-sm text-slate-400">
            Connect your browser to a private LiveKit room and test your
            microphone.
          </p>

          <div className="mt-7 rounded-xl border border-slate-700 bg-slate-800 p-5">
            <p className="text-sm text-slate-400">Connection status</p>

            <p className="mt-2 font-semibold">{status}</p>

            {roomName && (
              <div className="mt-5 space-y-2 text-sm">
                <p className="break-all text-slate-400">Room: {roomName}</p>

                <p className="text-slate-400">Participant: {identity}</p>
              </div>
            )}
          </div>

          {error && (
            <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          <div className="mt-7 flex flex-wrap gap-3">
            {!connected ? (
              <button
                onClick={connectToLiveKit}
                disabled={connecting}
                className="rounded-lg bg-blue-600 px-6 py-3 font-semibold hover:bg-blue-500 disabled:opacity-50"
              >
                {connecting ? "Connecting..." : "Connect and enable microphone"}
              </button>
            ) : (
              <button
                onClick={disconnectFromLiveKit}
                className="rounded-lg bg-red-600 px-6 py-3 font-semibold hover:bg-red-500"
              >
                Disconnect
              </button>
            )}
          </div>

          <p className="mt-6 text-xs leading-6 text-slate-500">
            Your browser will request microphone permission. Allow it to test
            audio publishing. The AI interviewer will be added in the next
            stage.
          </p>
        </section>
      </div>
    </main>
  );
}
