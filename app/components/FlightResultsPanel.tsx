"use client";

import React, { useState } from "react";
import { ParsedFlightOffer, WsMessageItem } from "../types/flight-api";
import { formatHHMM } from "../utils/flightApiHelpers";

interface FlightResultsPanelProps {
  flightOffers: ParsedFlightOffer[];
  supplierMeta: string;
  wsLogs: WsMessageItem[];
  onClearLogs: () => void;
  onSelectOfferForValidate: (offer: ParsedFlightOffer) => void;
}

export default function FlightResultsPanel({
  flightOffers,
  supplierMeta,
  wsLogs,
  onClearLogs,
  onSelectOfferForValidate,
}: FlightResultsPanelProps) {
  const [viewMode, setViewMode] = useState<"cards" | "logs">("cards");

  return (
    <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-7">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-white">
            Live Results ({flightOffers.length} Flights)
          </h3>
          {supplierMeta && (
            <p className="font-mono text-[11px] text-sky-400">{supplierMeta}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode("cards")}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              viewMode === "cards"
                ? "bg-sky-600 text-white"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            Flight Cards ({flightOffers.length})
          </button>
          <button
            onClick={() => setViewMode("logs")}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              viewMode === "logs"
                ? "bg-sky-600 text-white"
                : "bg-slate-800 text-slate-300"
            }`}
          >
            Raw WS Logs ({wsLogs.length})
          </button>
        </div>
      </div>

      {viewMode === "cards" ? (
        <div className="h-145 space-y-3 overflow-auto pr-1">
          {flightOffers.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center">
              <p className="text-sm font-medium text-slate-300">
                Abhi koi flight load nahi hui
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Left side se route select karke{" "}
                <strong className="text-sky-400">Search Live Flights</strong> dabayein. Agar
                error aaye to upar <strong className="text-slate-300">Raw WS Logs</strong> tab
                check karein.
              </p>
            </div>
          ) : (
            flightOffers.map((offer) => (
              <div
                key={offer.id}
                className="rounded-xl border border-slate-800 bg-slate-950 p-4 transition hover:border-sky-500/50"
              >
                {/* Top Row: Airline & Price */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/15 font-mono text-sm font-bold text-sky-300">
                      {offer.issuingAirline}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          Airline: {offer.issuingAirline}
                        </span>
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          Supplier #{offer.supplierCode}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-1.5 text-[11px]">
                        <span
                          className={
                            offer.refundable ? "text-emerald-400" : "text-slate-400"
                          }
                        >
                          {offer.refundable ? "Refundable" : "Non-Refundable"}
                        </span>
                        {offer.instantTicketing && (
                          <span className="text-sky-400">• Instant Ticket</span>
                        )}
                        {offer.brandedFareSupported && (
                          <span className="text-amber-400">• Branded Fares</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-lg font-bold text-emerald-400">
                      {offer.currency} {offer.totalFare.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Base: {offer.baseFare} • Tax: {offer.tax}
                    </div>
                  </div>
                </div>

                {/* Segments List */}
                <div className="mt-3 space-y-2.5">
                  {offer.ondPairs.map((pair, pIdx) => {
                    const details = Array.isArray(pair.flightDetails)
                      ? (pair.flightDetails as Array<Record<string, unknown>>)
                      : [];
                    return details.map((seg, sIdx) => {
                      const info =
                        (seg.flifo as Record<string, unknown>) ||
                        (seg.fInfo as Record<string, unknown>) ||
                        {};
                      const dt = (info.dateTime as Record<string, unknown>) || {};
                      const loc = (info.location as Record<string, unknown>) || {};
                      const comp = (info.companyId as Record<string, unknown>) || {};
                      const bag = Array.isArray(info.baggageAllowance)
                        ? (info.baggageAllowance[0] as Record<string, unknown>)
                        : undefined;

                      return (
                        <div
                          key={`${pIdx}-${sIdx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900/90 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-white">
                              {String(loc.depAirport || "")}{" "}
                              {formatHHMM(String(dt.depTime || ""))}
                            </span>
                            <span className="mx-2 text-slate-500">→</span>
                            <span className="font-mono font-semibold text-white">
                              {String(loc.arrAirport || "")}{" "}
                              {formatHHMM(String(dt.arrTime || ""))}
                            </span>
                            <span className="ml-2 text-[11px] text-slate-400">
                              ({String(dt.depDate || "")})
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                            <span>
                              Flight {String(comp.mktgAirline || "")}-
                              {String(info.flightNo || "")}
                            </span>
                            <span>
                              {Number(info.stops || 0) === 0
                                ? "Direct"
                                : `${info.stops} Stop`}
                            </span>
                            {bag && (
                              <span className="text-sky-300">
                                Bag: {String(bag.value || "0")} {String(bag.unit || "KG")}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })}
                </div>

                {/* Footer Action */}
                <div className="mt-3 flex items-center justify-between pt-1">
                  <span className="font-mono text-[10px] text-slate-500">
                    {offer.brands?.length
                      ? `${offer.brands.length} Brand Options Available`
                      : "Standard Fare"}
                  </span>
                  <button
                    onClick={() => onSelectOfferForValidate(offer)}
                    className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                  >
                    Validate Fare (Step 3) →
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="h-145 space-y-3 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3">
          <div className="flex justify-end">
            <button
              onClick={onClearLogs}
              className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-300"
            >
              Clear Logs
            </button>
          </div>
          {wsLogs.length === 0 ? (
            <p className="p-4 text-center font-mono text-xs text-slate-500">
              No WebSocket messages yet.
            </p>
          ) : (
            wsLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-slate-800 bg-slate-900/90 p-3"
              >
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span
                    className={`font-semibold uppercase ${
                      log.direction === "sent"
                        ? "text-amber-400"
                        : log.direction === "received"
                        ? "text-emerald-400"
                        : log.direction === "error"
                        ? "text-rose-400"
                        : "text-sky-400"
                    }`}
                  >
                    {log.direction}
                  </span>
                  <span className="font-mono text-slate-500">{log.timestamp}</span>
                </div>
                <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-xs text-slate-200">
                  {log.content}
                </pre>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}