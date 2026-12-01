"use client";

import React, { useMemo, useState } from "react";
import { ParsedFlightOffer, WsMessageItem } from "../types/flight-api";
import { formatHHMM } from "../utils/flightApiHelpers";

interface FlightResultsPanelProps {
  flightOffers: ParsedFlightOffer[];
  supplierMeta: string;
  wsLogs: WsMessageItem[];
  onClearLogs: () => void;
  onSelectOfferForGetBrands: (offer: ParsedFlightOffer) => void;
  onSelectOfferForValidate: (
    offer: ParsedFlightOffer,
    selectedBrandIdsByOnd?: Record<number, string>
  ) => void;
}

export default function FlightResultsPanel({
  flightOffers,
  supplierMeta,
  wsLogs,
  onClearLogs,
  onSelectOfferForGetBrands,
  onSelectOfferForValidate,
}: FlightResultsPanelProps) {
  const [viewMode, setViewMode] = useState<"cards" | "logs">("cards");
  const [selectedSupplierFilter, setSelectedSupplierFilter] = useState<number | "ALL">(
    "ALL"
  );
  const [selectedBrandsByOffer, setSelectedBrandsByOffer] = useState<
    Record<string, Record<number, string>>
  >({});

  const supplierCounts = useMemo(() => {
    const map = new Map<number, number>();
    for (const offer of flightOffers) {
      map.set(offer.supplierCode, (map.get(offer.supplierCode) || 0) + 1);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [flightOffers]);

  const filteredOffers = useMemo(() => {
    if (selectedSupplierFilter === "ALL") return flightOffers;
    return flightOffers.filter((o) => o.supplierCode === selectedSupplierFilter);
  }, [flightOffers, selectedSupplierFilter]);

  const handleSelectEmbeddedBrand = (
    offerId: string,
    ondId: number,
    brandId: string
  ) => {
    setSelectedBrandsByOffer((prev) => ({
      ...prev,
      [offerId]: {
        ...(prev[offerId] || {}),
        [ondId]: brandId,
      },
    }));
  };

  return (
    <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-7">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-white">
            Live Results ({filteredOffers.length} of {flightOffers.length} Flights)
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
            Flight Cards ({filteredOffers.length})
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

      {/* Supplier ID Filter Pills (For Certification Test Supplier IDs 2, 3, 11, 21) */}
      {viewMode === "cards" && supplierCounts.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-3">
          <span className="mr-1 text-[11px] text-slate-400">Filter Supplier:</span>
          <button
            type="button"
            onClick={() => setSelectedSupplierFilter("ALL")}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              selectedSupplierFilter === "ALL"
                ? "bg-emerald-600 text-white"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            All ({flightOffers.length})
          </button>
          {supplierCounts.map(([supCode, count]) => (
            <button
              key={supCode}
              type="button"
              onClick={() => setSelectedSupplierFilter(supCode)}
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                selectedSupplierFilter === supCode
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              Supplier #{supCode} ({count})
            </button>
          ))}
        </div>
      )}

      {viewMode === "cards" ? (
        <div className="h-145 space-y-3 overflow-auto pr-1">
          {filteredOffers.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-slate-950/60 p-6 text-center">
              <p className="text-sm font-medium text-slate-300">
                Abhi koi flight show nahi ho rahi
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Left side se Test Preset ya route select karke{" "}
                <strong className="text-sky-400">Search Live Flights</strong> dabayein.
              </p>
            </div>
          ) : (
            filteredOffers.map((offer) => {
              const offerBrandMap = selectedBrandsByOffer[offer.id] || {};
              return (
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
                          <span className="rounded bg-indigo-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-300">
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
                            <span className="text-amber-400">
                              • Branded Fares (
                              {offer.brandedFareSeparate ? "Separate API" : "Embedded"})
                            </span>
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
                  <div className="mt-3 space-y-2">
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
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300 mr-2">
                                Leg {pIdx + 1}
                              </span>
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
                                {String(comp.mktgAirline || "")}-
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

                  {/* Embedded Brands Picker (Supports Mixed Brands like Value + Flex) */}
                  {offer.brands && offer.brands.length > 0 && (
                    <div className="mt-3 rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5">
                      <div className="mb-1.5 text-[11px] font-semibold text-amber-300">
                        Select Embedded Brand (Leg-wise):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {offer.brands.map((b, bIdx) => {
                          const ondId = Number(b.ondID ?? 0);
                          const bId = String(b.brandId || "");
                          const isSelected = offerBrandMap[ondId] === bId;
                          return (
                            <button
                              key={bIdx}
                              type="button"
                              onClick={() =>
                                handleSelectEmbeddedBrand(offer.id, ondId, bId)
                              }
                              className={`rounded border px-2 py-1 text-[11px] transition ${
                                isSelected
                                  ? "border-amber-400 bg-amber-500/30 font-semibold text-white"
                                  : "border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-500/50"
                              }`}
                            >
                              Leg {ondId + 1}: {String(b.brandName || `Brand ${bId}`)} (
                              {String(b.currency || offer.currency)}{" "}
                              {String(b.total || "0")})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="font-mono text-[10px] text-slate-500">
                      {offer.brands?.length
                        ? `${offer.brands.length} Embedded Brands`
                        : offer.brandedFareSupported
                        ? "Call Get Brands API first"
                        : "Standard Fare"}
                    </span>
                    <div className="flex items-center gap-2">
                      {offer.brandedFareSupported && (
                        <button
                          type="button"
                          onClick={() => onSelectOfferForGetBrands(offer)}
                          className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                        >
                          Get Brands →
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectOfferForValidate(offer, offerBrandMap)}
                        className="rounded-lg bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500"
                      >
                        Validate Fare →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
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