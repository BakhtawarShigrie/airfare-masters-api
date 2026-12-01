"use client";

import React, { useState } from "react";
import { CertificationLogEntry } from "../types/flight-api";

interface CertificationLogsModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: CertificationLogEntry[];
  activeTestLabel: string;
  onTestLabelChange: (label: string) => void;
  onClearLogs: () => void;
}

export default function CertificationLogsModal({
  isOpen,
  onClose,
  logs,
  activeTestLabel,
  onTestLabelChange,
  onClearLogs,
}: CertificationLogsModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const exportBundle = {
    project: "Airfare Masters — AIQS API Certification",
    testCaseName: activeTestLabel || "Certification_Test_Run",
    exportedAt: new Date().toISOString(),
    totalStepsCaptured: logs.length,
    steps: logs,
  };

  const handleDownloadJson = () => {
    const safeName = (activeTestLabel || "certification_logs")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .toLowerCase();
    const blob = new Blob([JSON.stringify(exportBundle, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeName}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyAll = async () => {
    await navigator.clipboard.writeText(JSON.stringify(exportBundle, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 bg-slate-950 px-5 py-4">
          <div>
            <h3 className="text-lg font-bold text-white">
              API Certification Logs Recorder ({logs.length} Steps)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Har Search, Validate, Ancillary, Book, Retrieve, Reprice, Issue, Void aur
              Cancel ka RQ/RS yahan auto-save hota hai.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-sm font-bold text-slate-300 hover:bg-rose-500/20 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="border-b border-slate-800 bg-slate-900/90 px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2">
              <label className="text-xs font-semibold text-slate-300">
                Test Case Folder/File Name:
              </label>
              <input
                type="text"
                value={activeTestLabel}
                onChange={(e) => onTestLabelChange(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-amber-300"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadJson}
                disabled={logs.length === 0}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                Download Logs (.json)
              </button>
              <button
                type="button"
                onClick={handleCopyAll}
                disabled={logs.length === 0}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40"
              >
                {copied ? "Copied!" : "Copy All"}
              </button>
              <button
                type="button"
                onClick={onClearLogs}
                disabled={logs.length === 0}
                className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25 disabled:opacity-40"
              >
                Clear
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {logs.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/60 p-8 text-center text-xs text-slate-400">
              Abhi koi API call record nahi hui. Test Case 1 se 5 chalayein, tamam RQ aur
              RS yahan jama ho jayenge.
            </div>
          ) : (
            logs.map((entry, idx) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono font-bold text-sky-300">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-white">{entry.stepName}</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      ({entry.endpoint})
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-300">
                    Status: {String(entry.status)} • {entry.timestamp}
                  </span>
                </div>

                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <details className="rounded bg-slate-900 p-2">
                    <summary className="cursor-pointer font-mono text-[11px] text-amber-300">
                      View Request (RQ)
                    </summary>
                    <pre className="mt-1.5 max-h-48 overflow-auto font-mono text-[10px] text-slate-300">
                      {JSON.stringify(entry.request, null, 2)}
                    </pre>
                  </details>
                  <details className="rounded bg-slate-900 p-2">
                    <summary className="cursor-pointer font-mono text-[11px] text-emerald-300">
                      View Response (RS)
                    </summary>
                    <pre className="mt-1.5 max-h-48 overflow-auto font-mono text-[10px] text-slate-300">
                      {JSON.stringify(entry.response, null, 2)}
                    </pre>
                  </details>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}