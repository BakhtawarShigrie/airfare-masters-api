"use client";

import React from "react";
import { AuthResult } from "../types/flight-api";

interface AuthCheckTabProps {
  authLoading: boolean;
  accessToken: string;
  authResult: AuthResult | null;
  onRunAuth: () => void;
}

export default function AuthCheckTab({
  authLoading,
  accessToken,
  authResult,
  onRunAuth,
}: AuthCheckTabProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <h2 className="mb-2 text-base font-semibold text-white">
          Cognito USER_PASSWORD_AUTH Check
        </h2>
        <p className="mb-4 text-xs text-slate-400">
          Postman collection ke exact endpoint par POST request bhej kar{" "}
          <code className="text-emerald-400">idToken</code> aur{" "}
          <code className="text-sky-400">accessToken</code> hasil karta hai.
        </p>

        <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">Endpoint:</span>
            <span className="break-all text-right font-mono text-sky-300">
              https://pp-auth-api.aiqs.link/auth/cognito/client/user/signin/initiate
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Auth Flow:</span>
            <span className="font-mono text-emerald-400">USER_PASSWORD_AUTH</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Client ID:</span>
            <span className="font-mono text-slate-200">6tvsrg4go69ktu9f4369tvmvi8</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Username:</span>
            <span className="font-mono text-slate-200">apidev@gmail.com</span>
          </div>
          {accessToken && (
            <div className="flex justify-between">
              <span className="text-slate-400">Access Token:</span>
              <span className="font-mono text-emerald-400">
                Captured ({accessToken.slice(0, 18)}...)
              </span>
            </div>
          )}
        </div>

        <button
          onClick={onRunAuth}
          disabled={authLoading}
          className="mt-5 w-full rounded-lg bg-linear-to-r from-emerald-500 to-teal-600 py-2.5 text-sm font-semibold text-white shadow hover:from-emerald-400 hover:to-teal-500 disabled:opacity-50"
        >
          {authLoading ? "Connecting to Cognito..." : "Run Auth & Get IdToken"}
        </button>
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">Auth API Response</h3>
          {authResult && (
            <span
              className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold ${
                authResult.ok
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-rose-500/20 text-rose-300"
              }`}
            >
              HTTP {authResult.status} • {authResult.durationMs}ms
            </span>
          )}
        </div>

        <pre className="h-80 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-300">
          {authResult
            ? JSON.stringify(authResult, null, 2)
            : "// Click 'Run Auth & Get IdToken' to authenticate..."}
        </pre>
      </div>
    </div>
  );
}