
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { saveAuth } from "../lib/auth";

const API_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

type AuthResponse = {
  token: string;
  name: string;
  email: string;
};

export default function LoginPage() {
  const router = useRouter();

  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setLoading(true);

    const endpoint = isRegister
      ? "/api/auth/register"
      : "/api/auth/login";

    const body = isRegister
      ? { name, email, password }
      : { email, password };

    try {
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail ||
            data.message ||
            data.errors?.[0]?.defaultMessage ||
            "Authentication failed. Please try again."
        );
      }

      const authData = data as AuthResponse;

      saveAuth(
        authData.token,
        authData.name,
        authData.email
      );

      router.replace("/");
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

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#09090f] px-5 py-10 text-white">

      {/* Background decorations */}
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-96 w-96 rounded-full bg-violet-600/20 blur-[120px]" />

      <div className="relative z-10 w-full max-w-md">

        {/* Branding */}
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-2xl font-extrabold shadow-lg shadow-indigo-500/25">
            IQ
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight">
            Interview
            <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
              IQ
            </span>
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            Understand. Explain. Improve. Succeed.
          </p>
        </div>

        {/* Authentication card */}
        <div className="rounded-2xl border border-white/10 bg-[#12121c]/90 p-7 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-8">

          <h2 className="text-2xl font-semibold tracking-tight">
            {isRegister
              ? "Create your account"
              : "Welcome back"}
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            {isRegister
              ? "Start improving your technical interview skills."
              : "Log in to continue your interview preparation."}
          </p>

          <form
            onSubmit={handleSubmit}
            className="mt-7 space-y-5"
          >

            {isRegister && (
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300">
                  Full name
                </label>

                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                  maxLength={100}
                  className="w-full rounded-xl border border-white/10 bg-[#1b1b29] px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Email address
              </label>

              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-xl border border-white/10 bg-[#1b1b29] px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Password
              </label>

              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                required
                minLength={8}
                maxLength={72}
                className="w-full rounded-xl border border-white/10 bg-[#1b1b29] px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 font-semibold text-white shadow-lg shadow-indigo-600/20 transition duration-200 hover:from-indigo-500 hover:to-violet-500 hover:shadow-indigo-500/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? "Please wait..."
                : isRegister
                  ? "Create account"
                  : "Log in"}
            </button>
          </form>

          {/* Switch login/register */}
          <div className="mt-7 text-center text-sm text-slate-400">
            {isRegister
              ? "Already have an account?"
              : "Don't have an account?"}

            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setError("");
              }}
              className="ml-2 font-semibold text-indigo-400 transition hover:text-violet-300"
            >
              {isRegister ? "Log in" : "Register"}
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          Your journey towards better technical communication starts here.
        </p>

      </div>
    </main>
  );
}
