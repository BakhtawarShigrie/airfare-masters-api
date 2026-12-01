"use client";

import React from "react";
import {
  SearchEngineMode,
  SearchFormState,
  WsHandshakeMode,
} from "../types/flight-api";

interface FlightSearchFormProps {
  form: SearchFormState;
  onUpdateForm: (patch: Partial<SearchFormState>) => void;
  engineMode: SearchEngineMode;
  onEngineModeChange: (mode: SearchEngineMode) => void;
  wsUrl: string;
  onWsUrlChange: (url: string) => void;
  wsHandshakeMode: WsHandshakeMode;
  onWsHandshakeModeChange: (mode: WsHandshakeMode) => void;
  wsStatus: "disconnected" | "connecting" | "connected";
  effectivePayload: string;
  isPayloadOverridden: boolean;
  onPayloadOverride: (value: string | null) => void;
  onSearch: () => void;
  onDisconnect: () => void;
}

export default function FlightSearchForm({
  form,
  onUpdateForm,
  engineMode,
  onEngineModeChange,
  wsUrl,
  onWsUrlChange,
  wsHandshakeMode,
  onWsHandshakeModeChange,
  wsStatus,
  effectivePayload,
  isPayloadOverridden,
  onPayloadOverride,
  onSearch,
  onDisconnect,
}: FlightSearchFormProps) {
  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-5">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-white">Search Flights</h2>
        <select
          value={form.searchCommand}
          onChange={(e) =>
            onUpdateForm({
              searchCommand: e.target.value as "FlightSearchRQ" | "CalendarSearchRQ",
            })
          }
          className="rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-sky-300"
        >
          <option value="FlightSearchRQ">FlightSearchRQ (Full)</option>
          <option value="CalendarSearchRQ">CalendarSearchRQ (±3 Days)</option>
        </select>
      </div>

      {/* Connection Engine Toggle */}
      <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5">
        <span className="mb-1.5 block text-[11px] font-medium text-slate-400">
          Connection Method:
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onEngineModeChange("server_bridge")}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
              engineMode === "server_bridge"
                ? "bg-emerald-600 text-white"
                : "bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            Server Bridge (Auto)
          </button>
          <button
            type="button"
            onClick={() => onEngineModeChange("browser_direct")}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
              engineMode === "browser_direct"
                ? "bg-sky-600 text-white"
                : "bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            Browser Direct WS
          </button>
        </div>
      </div>

      {/* Trip Type & Non-Stop */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {[
            { code: "O", label: "One Way" },
            { code: "R", label: "Round Trip" },
          ].map((t) => (
            <button
              key={t.code}
              onClick={() => onUpdateForm({ tripType: t.code as "O" | "R" })}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                form.tripType === t.code
                  ? "bg-sky-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={form.nonStop}
            onChange={(e) => onUpdateForm({ nonStop: e.target.checked })}
            className="rounded border-slate-700 bg-slate-950 text-sky-500"
          />
          Direct Flights Only
        </label>
      </div>

      {/* Origin / Destination / Dates */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">From (IATA)</label>
          <input
            type="text"
            maxLength={3}
            value={form.origin}
            onChange={(e) => onUpdateForm({ origin: e.target.value.toUpperCase() })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold uppercase text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">To (IATA)</label>
          <input
            type="text"
            maxLength={3}
            value={form.destination}
            onChange={(e) => onUpdateForm({ destination: e.target.value.toUpperCase() })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm font-bold uppercase text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Departure Date</label>
          <input
            type="date"
            value={form.departureDate}
            onChange={(e) => onUpdateForm({ departureDate: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Return Date</label>
          <input
            type="date"
            disabled={form.tripType === "O"}
            value={form.returnDate}
            onChange={(e) => onUpdateForm({ returnDate: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white disabled:opacity-40"
          />
        </div>
      </div>

      {/* Passengers & Cabin */}
      <div className="grid grid-cols-4 gap-2">
        <div>
          <label className="mb-1 block text-xs text-slate-400">Adults</label>
          <input
            type="number"
            min={1}
            max={9}
            value={form.adults}
            onChange={(e) =>
              onUpdateForm({ adults: Math.max(1, Number(e.target.value) || 1) })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Children</label>
          <input
            type="number"
            min={0}
            max={8}
            value={form.childrenCount}
            onChange={(e) =>
              onUpdateForm({ childrenCount: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Infants</label>
          <input
            type="number"
            min={0}
            max={9}
            value={form.infants}
            onChange={(e) =>
              onUpdateForm({ infants: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Cabin</label>
          <select
            value={form.cabin}
            onChange={(e) =>
              onUpdateForm({
                cabin: e.target.value as "Y" | "W" | "M" | "C" | "F",
              })
            }
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-xs text-white"
          >
            <option value="Y">Y (Economy)</option>
            <option value="W">W (Prem Eco)</option>
            <option value="M">M (Std Eco)</option>
            <option value="C">C (Business)</option>
            <option value="F">F (First)</option>
          </select>
        </div>
      </div>

      {/* Preferred Airline & Handshake Option */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">
            Preferred Airline (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. EK, PK, FZ"
            value={form.preferredAirline}
            onChange={(e) => onUpdateForm({ preferredAirline: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs uppercase text-white placeholder-slate-600"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">
            {engineMode === "browser_direct" ? "Browser WS Mode" : "WSS Endpoint"}
          </label>
          {engineMode === "browser_direct" ? (
            <select
              value={wsHandshakeMode}
              onChange={(e) =>
                onWsHandshakeModeChange(e.target.value as WsHandshakeMode)
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-sky-300"
            >
              <option value="raw">Raw wss:// (No Query)</option>
              <option value="subprotocol_bearer">Subprotocol (Bearer, Token)</option>
              <option value="path_message">Path /message</option>
              <option value="query_token">Query ?token=...</option>
            </select>
          ) : (
            <input
              type="text"
              value={wsUrl}
              onChange={(e) => onWsUrlChange(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300"
            />
          )}
        </div>
      </div>

      {/* Raw FlightRQ JSON */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <label className="text-xs text-slate-400">
            Generated <code className="text-sky-400">FlightSearchRQ</code> JSON (Editable)
          </label>
          {isPayloadOverridden && (
            <button
              type="button"
              onClick={() => onPayloadOverride(null)}
              className="text-[11px] text-sky-400 hover:underline"
            >
              Reset to Form
            </button>
          )}
        </div>
        <textarea
          rows={7}
          value={effectivePayload}
          onChange={(e) => onPayloadOverride(e.target.value)}
          className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-[11px] text-amber-200 focus:border-sky-500 focus:outline-none"
        />
      </div>

      <div className="flex gap-3">
        <button
          onClick={onSearch}
          disabled={wsStatus === "connecting"}
          className="flex-1 rounded-lg bg-linear-to-r from-sky-500 to-indigo-600 py-2.5 text-sm font-semibold text-white shadow hover:from-sky-400 hover:to-indigo-500 disabled:opacity-50"
        >
          {wsStatus === "connecting" ? "Searching Live Flights..." : "Search Live Flights"}
        </button>
        {wsStatus !== "disconnected" && (
          <button
            onClick={onDisconnect}
            className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/25"
          >
            Stop
          </button>
        )}
      </div>
    </div>
  );
}