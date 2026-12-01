"use client";

import React from "react";

interface ConsoleHeaderProps {
  agencyCode: string;
  idToken: string;
  onIdTokenChange: (value: string) => void;
  wsStatus: "disconnected" | "connecting" | "connected";
  authLoading: boolean;
  onGenerateToken: () => void;
  copiedToken: boolean;
  onCopyToken: () => void;
  certLogsCount: number;
  onOpenCertLogs: () => void;
}

export default function ConsoleHeader({
  agencyCode,
  idToken,
  onIdTokenChange,
  wsStatus,
  authLoading,
  onGenerateToken,
  copiedToken,
  onCopyToken,
  certLogsCount,
  onOpenCertLogs,
}: ConsoleHeaderProps) {
  return (
    <>
      <header className="border-b border-slate-800 bg-slate-900/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              Airfare Masters — Live Flight API &amp; Certification Console
            </h1>
            <p className="text-xs text-slate-400">
              Cognito Auth • WebSocket Search (O/R/M + Calendar) • Swagger Booking,
              Ancillaries &amp; Reprice
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={onOpenCertLogs}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-semibold text-amber-300 transition hover:bg-amber-500/25"
            >
              Certification Logs ({certLogsCount})
            </button>

            {agencyCode && (
              <span className="rounded-full border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 font-mono text-indigo-300">
                Agency: {agencyCode}
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                idToken
                  ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-300"
                  : "border border-amber-500/30 bg-amber-500/15 text-amber-300"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  idToken ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {idToken ? "IdToken Active" : "No IdToken"}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                wsStatus === "connected"
                  ? "border border-sky-500/30 bg-sky-500/15 text-sky-300"
                  : "border border-slate-700 bg-slate-800 text-slate-400"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  wsStatus === "connected" ? "animate-pulse bg-sky-400" : "bg-slate-500"
                }`}
              />
              WS: {wsStatus.toUpperCase()}
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 pt-6">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                Active Cognito IdToken (Used in FlightSearchRQ &amp; Bearer Header)
              </label>
              <input
                type="text"
                value={idToken}
                onChange={(e) => onIdTokenChange(e.target.value)}
                placeholder="Click 'Generate IdToken' to authenticate..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300 placeholder-slate-600 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div className="flex items-center gap-2 sm:pt-5">
              <button
                onClick={onGenerateToken}
                disabled={authLoading}
                className="rounded-lg bg-linear-to-r from-sky-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow hover:from-sky-400 hover:to-blue-500 disabled:opacity-50"
              >
                {authLoading ? "Authenticating..." : "1. Generate IdToken"}
              </button>
              {idToken && (
                <button
                  onClick={onCopyToken}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  {copiedToken ? "Copied!" : "Copy"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}