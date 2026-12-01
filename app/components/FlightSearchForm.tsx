"use client";

import React from "react";
import {
  OndLegInput,
  SearchEngineMode,
  SearchFormState,
  WsHandshakeMode,
} from "../types/flight-api";

interface FlightSearchFormProps {
  form: SearchFormState;
  onUpdateForm: (patch: Partial<SearchFormState>) => void;
  onApplyTestPreset: (testNumber: 1 | 2 | 3 | 4 | 5) => void;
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

const TEST_PRESETS: Array<{
  num: 1 | 2 | 3 | 4 | 5;
  label: string;
  hint: string;
}> = [
  { num: 1, label: "Test 1: ISB-KHI-ISB", hint: "1 ADT • Sup #2 • Freedom • Void+Cancel" },
  { num: 2, label: "Test 2: DXB-JNB-DXB", hint: "1 ADT 2 CHD • ET • Sup #2 • Reprice" },
  { num: 3, label: "Test 3: DXB-KWI-JED", hint: "Multi-City • 2A 1C 1I • J9 • Sup #11" },
  { num: 4, label: "Test 4: DXB-ISB", hint: "One-Way • 2A 1C 1I • PA Flexi • Sup #21" },
  { num: 5, label: "Test 5: DXB-SKT-DXB", hint: "Round • 2A 1C 1I • FZ Value+Flex • Sup #3" },
];

export default function FlightSearchForm({
  form,
  onUpdateForm,
  onApplyTestPreset,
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
  const handleTripTypeChange = (newType: "O" | "R" | "M") => {
    const firstLeg = form.legs[0] || {
      originLocation: "ISB",
      destinationLocation: "KHI",
      departureDate: "",
    };

    if (newType === "O") {
      onUpdateForm({ tripType: "O", legs: [firstLeg] });
    } else if (newType === "R") {
      const secondLeg: OndLegInput = form.legs[1] || {
        originLocation: firstLeg.destinationLocation,
        destinationLocation: firstLeg.originLocation,
        departureDate: firstLeg.departureDate,
      };
      onUpdateForm({ tripType: "R", legs: [firstLeg, secondLeg] });
    } else {
      const secondLeg: OndLegInput = form.legs[1] || {
        originLocation: firstLeg.destinationLocation,
        destinationLocation: "JED",
        departureDate: firstLeg.departureDate,
      };
      onUpdateForm({ tripType: "M", legs: [firstLeg, secondLeg] });
    }
  };

  const handleLegChange = (idx: number, patch: Partial<OndLegInput>) => {
    const updated = form.legs.map((leg, i) => (i === idx ? { ...leg, ...patch } : leg));
    // Auto-mirror return origin/destination in Round-Trip mode
    if (form.tripType === "R" && idx === 0 && updated[1]) {
      if (patch.originLocation !== undefined) {
        updated[1] = { ...updated[1], destinationLocation: patch.originLocation };
      }
      if (patch.destinationLocation !== undefined) {
        updated[1] = { ...updated[1], originLocation: patch.destinationLocation };
      }
    }
    onUpdateForm({ legs: updated });
  };

  const handleAddLeg = () => {
    const lastLeg = form.legs[form.legs.length - 1];
    const nextLeg: OndLegInput = {
      originLocation: lastLeg?.destinationLocation || "KWI",
      destinationLocation: "JED",
      departureDate: lastLeg?.departureDate || "",
    };
    onUpdateForm({ tripType: "M", legs: [...form.legs, nextLeg] });
  };

  const handleRemoveLeg = (idx: number) => {
    if (form.legs.length <= 2) return;
    onUpdateForm({ legs: form.legs.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-5">
      {/* Certification Test Presets */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            1-Click Certification Test Presets
          </span>
          <span className="text-[10px] text-amber-200/80">Auto-fills Route &amp; Pax</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {TEST_PRESETS.map((preset) => (
            <button
              key={preset.num}
              type="button"
              title={preset.hint}
              onClick={() => onApplyTestPreset(preset.num)}
              className="rounded-md border border-amber-500/40 bg-slate-950 px-2 py-1 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/20"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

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

      {/* Trip Type (O / R / M) & Non-Stop */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {[
            { code: "O", label: "One Way" },
            { code: "R", label: "Round Trip" },
            { code: "M", label: "Multi-City" },
          ].map((t) => (
            <button
              key={t.code}
              type="button"
              onClick={() => handleTripTypeChange(t.code as "O" | "R" | "M")}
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
          Direct Only
        </label>
      </div>

      {/* Dynamic Flight Legs (1 for O, 2 for R, 2+ for M) */}
      <div className="space-y-2.5">
        {form.legs.map((leg, idx) => (
          <div
            key={idx}
            className="rounded-lg border border-slate-800 bg-slate-950/90 p-3"
          >
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase text-sky-400">
                {form.tripType === "R"
                  ? idx === 0
                    ? "Outbound Leg"
                    : "Return Leg"
                  : `Flight Leg ${idx + 1}`}
              </span>
              {form.tripType === "M" && form.legs.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveLeg(idx)}
                  className="text-[11px] text-rose-400 hover:underline"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] text-slate-400">From</label>
                <input
                  type="text"
                  maxLength={3}
                  value={leg.originLocation}
                  onChange={(e) =>
                    handleLegChange(idx, {
                      originLocation: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold uppercase text-white"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-slate-400">To</label>
                <input
                  type="text"
                  maxLength={3}
                  value={leg.destinationLocation}
                  onChange={(e) =>
                    handleLegChange(idx, {
                      destinationLocation: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold uppercase text-white"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-slate-400">Date</label>
                <input
                  type="date"
                  value={leg.departureDate}
                  onChange={(e) =>
                    handleLegChange(idx, { departureDate: e.target.value })
                  }
                  className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          </div>
        ))}

        {form.tripType === "M" && (
          <button
            type="button"
            onClick={handleAddLeg}
            className="w-full rounded-lg border border-dashed border-sky-500/40 bg-sky-500/10 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/20"
          >
            + Add Another Multi-City Leg
          </button>
        )}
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

      {/* Preferred Airline & Connection Mode */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs text-slate-400">
            Preferred Airline (Optional)
          </label>
          <input
            type="text"
            placeholder="e.g. ET, J9, PA, FZ"
            value={form.preferredAirline}
            onChange={(e) => onUpdateForm({ preferredAirline: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs uppercase text-white placeholder-slate-600"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-slate-400">Connection Mode</label>
          <select
            value={engineMode}
            onChange={(e) => onEngineModeChange(e.target.value as SearchEngineMode)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-emerald-300"
          >
            <option value="server_bridge">Server Bridge (Recommended)</option>
            <option value="browser_direct">Browser Direct WS</option>
          </select>
        </div>
      </div>

      {engineMode === "browser_direct" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs text-slate-400">WSS Endpoint</label>
            <input
              type="text"
              value={wsUrl}
              onChange={(e) => onWsUrlChange(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-300"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-400">Browser Handshake</label>
            <select
              value={wsHandshakeMode}
              onChange={(e) =>
                onWsHandshakeModeChange(e.target.value as WsHandshakeMode)
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-sky-300"
            >
              <option value="raw">Raw wss://</option>
              <option value="subprotocol_bearer">Subprotocol Bearer</option>
              <option value="path_message">Path /message</option>
              <option value="query_token">Query ?token=</option>
            </select>
          </div>
        </div>
      )}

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
          rows={6}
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