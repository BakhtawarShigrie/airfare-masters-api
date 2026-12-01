"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RestResult } from "../types/flight-api";
import { formatHHMM } from "../utils/flightApiHelpers";

interface RestResponseModalProps {
  isOpen: boolean;
  onClose: () => void;
  restResult: RestResult | null;
  endpointPath: string;
}

const COMMAND_LABELS: Record<string, { title: string; subtitle: string }> = {
  FlightValidateRS: {
    title: "Fare & Seat Validation",
    subtitle: "Live airline rate aur seat availability confirm ho gayi hai",
  },
  FlightBookRS: {
    title: "Flight Reservation (PNR Created)",
    subtitle: "Airline booking / PNR ka record aur status",
  },
  FlightRetrieveBookingRS: {
    title: "PNR & Booking Details",
    subtitle: "Booking ka taaza tareen status, passengers aur ticket details",
  },
  FlightIssueTicketRS: {
    title: "E-Ticket Issuance",
    subtitle: "Electronic ticket numbers aur issuance confirmation",
  },
  FlightFareruleRS: {
    title: "Fare Rules & Penalties",
    subtitle: "Ticket refund, date change aur airline conditions",
  },
  FlightBrandRS: {
    title: "Branded Fare Packages",
    subtitle: "Available fare families, baggage aur inclusions",
  },
  FlightCancelPnrRS: {
    title: "PNR Cancellation",
    subtitle: "Reservation cancellation confirmation",
  },
  TicketCancelRS: {
    title: "E-Ticket Void",
    subtitle: "Issued ticket void confirmation",
  },
};

function asRecord(val: unknown): Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

function asArray(val: unknown): Array<Record<string, unknown>> {
  return Array.isArray(val) ? (val as Array<Record<string, unknown>>) : [];
}

function getBookingStatusBadge(code: string): { label: string; style: string } {
  switch (code.toUpperCase()) {
    case "HK":
      return {
        label: "HK — Confirmed / Held",
        style: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
      };
    case "OK":
      return {
        label: "OK — Ticket Issued",
        style: "bg-sky-500/20 text-sky-300 border-sky-500/40",
      };
    case "FC":
      return {
        label: "FC — Fare Changed",
        style: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      };
    case "RQ":
      return {
        label: "RQ — Pending Confirmation",
        style: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      };
    case "RF":
    case "TF":
    case "XX":
      return {
        label: `${code.toUpperCase()} — Failed / Cancelled`,
        style: "bg-rose-500/20 text-rose-300 border-rose-500/40",
      };
    default:
      return {
        label: code || "Processed",
        style: "bg-slate-800 text-slate-300 border-slate-700",
      };
  }
}

export default function RestResponseModal({
  isOpen,
  onClose,
  restResult,
  endpointPath,
}: RestResponseModalProps) {
  const [showRawExplorer, setShowRawExplorer] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const parsed = useMemo(() => {
    if (!restResult || typeof restResult.data !== "object" || restResult.data === null) {
      return null;
    }

    const root = asRecord(restResult.data);
    const resp = asRecord(root.response);
    const content = asRecord(resp.content);
    const node = asRecord(resp.node);
    const command = String(content.command || "");

    const validateRS = asRecord(content.validateFareResponse);
    const bookRS = asRecord(content.bookFlightRS);
    const bookResult = asRecord(content.bookFlightResult);
    const tripRS = asRecord(content.tripDetailRS);
    const tripUiData = asRecord(asRecord(tripRS.tripDetailsUiData).response);
    const issueRS = asRecord(content.issueTicketRS);
    const fareRuleRS = asRecord(content.fareRuleResponse);
    const brandRS = asRecord(content.brandResponse);
    const cancelRS = asRecord(content.cancelPnrRS);
    const voidRS = asRecord(content.airVoidDocumentRsp);

    const pnr = String(
      bookRS.pnr ||
        bookResult.pnr ||
        tripRS.pnr ||
        tripUiData.pnr ||
        issueRS.pnr ||
        cancelRS.pnr ||
        ""
    );
    const bookingRefId = String(
      bookRS.bookingRefId ||
        bookResult.bookingRefId ||
        tripRS.bookingRefId ||
        issueRS.bookingRefId ||
        cancelRS.bookingRefId ||
        voidRS.bookingRefId ||
        ""
    );
    const bookingStatus = String(
      bookRS.bookingStatus ||
        bookResult.status ||
        tripUiData.bookingStatus ||
        issueRS.bookingStatus ||
        ""
    );
    const ticketStatus = String(issueRS.ticketStatus || "");
    const ttl = String(bookRS.ticketingTimeLimit || "");
    const sealedToken = String(validateRS.sealed || tripRS.sealed || "");

    const fareObj =
      Object.keys(asRecord(validateRS.fare)).length > 0
        ? asRecord(validateRS.fare)
        : Object.keys(asRecord(tripUiData.fare)).length > 0
        ? asRecord(tripUiData.fare)
        : Object.keys(asRecord(brandRS.fare)).length > 0
        ? asRecord(brandRS.fare)
        : Object.keys(bookRS).length > 0 && bookRS.totalAmount !== undefined
        ? {
            total: bookRS.totalAmount,
            currency: bookRS.currency || node.currency || "PKR",
          }
        : {};

    const fareBreakup =
      asArray(validateRS.fareBreakup).length > 0
        ? asArray(validateRS.fareBreakup)
        : asArray(tripUiData.costBreakuppax);

    const validateSegments = asArray(validateRS.segmentGroup);
    const retrieveOndPairs = asArray(tripUiData.ondPairs);

    const travelers =
      asArray(issueRS.travelerInfo).length > 0
        ? asArray(issueRS.travelerInfo)
        : asArray(tripUiData.travelerInfo);

    const miniRules = asArray(fareRuleRS.miniRules);
    const airFareRules = asArray(fareRuleRS.airFareRule);
    const brands = asArray(brandRS.brands);
    const voidResults = asArray(voidRS.voidResultInfo);

    const flags = {
      instantTicketing:
        validateRS.instantTicketing !== undefined
          ? Boolean(validateRS.instantTicketing)
          : undefined,
      bookOnHold:
        validateRS.bookOnHold !== undefined ? Boolean(validateRS.bookOnHold) : undefined,
      fareRuleOffered:
        validateRS.fareRuleOffered !== undefined
          ? Boolean(validateRS.fareRuleOffered)
          : undefined,
      addAncillaryBaggage:
        validateRS.addAncillaryBaggage !== undefined
          ? Boolean(validateRS.addAncillaryBaggage)
          : undefined,
      addAncillaryMeal:
        validateRS.addAncillaryMeal !== undefined
          ? Boolean(validateRS.addAncillaryMeal)
          : undefined,
      addAncillarySeat:
        validateRS.addAncillarySeat !== undefined
          ? Boolean(validateRS.addAncillarySeat)
          : undefined,
    };

    const warningMsg = String(asRecord(content.warning).message || "");
    const errorMsg = String(
      restResult.error ||
        root.message ||
        root.error ||
        bookRS.errorMessage ||
        asRecord(resp.error).message ||
        ""
    );
    const fareErrors = asArray(validateRS.fareErrors);
    const supplierRemarks = Array.isArray(tripRS.supplierRemarks)
      ? (tripRS.supplierRemarks as string[])
      : [];

    return {
      root,
      command,
      supplierCode: resp.supplierCode,
      agencyCode: String(node.agencyCode || ""),
      pnr,
      bookingRefId,
      bookingStatus,
      ticketStatus,
      ttl,
      sealedToken,
      fareObj,
      fareBreakup,
      validateSegments,
      retrieveOndPairs,
      travelers,
      miniRules,
      airFareRules,
      brands,
      voidResults,
      flags,
      warningMsg,
      errorMsg,
      fareErrors,
      supplierRemarks,
    };
  }, [restResult]);

  const formattedRawJson = useMemo(() => {
    if (!restResult) return "";
    try {
      return String(JSON.stringify(restResult.data ?? "", null, 2) ?? "");
    } catch {
      return String(restResult.data ?? "");
    }
  }, [restResult]);

  if (!isOpen || !restResult) return null;

  const headerInfo =
    (parsed?.command && COMMAND_LABELS[parsed.command]) || {
      title: parsed?.command || "API Response Summary",
      subtitle: endpointPath,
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
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-white">{headerInfo.title}</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold ${
                  restResult.ok
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-rose-500/20 text-rose-300"
                }`}
              >
                HTTP {restResult.status} • {restResult.durationMs}ms
              </span>
              {parsed?.supplierCode !== undefined && (
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                  Supplier #{String(parsed.supplierCode)}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-400">{headerInfo.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-sm font-bold text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/20 hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {(!restResult.ok || parsed?.errorMsg) && parsed?.errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-300">
                API Message / Error
              </div>
              <p className="mt-1 text-sm text-rose-100">{parsed.errorMsg}</p>
            </div>
          )}

          {parsed?.warningMsg && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Supplier Warning
              </div>
              <p className="mt-1 text-sm text-amber-100">{parsed.warningMsg}</p>
            </div>
          )}

          {(parsed?.pnr || parsed?.bookingRefId || parsed?.bookingStatus) && (
            <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950 p-4 sm:grid-cols-3">
              {parsed.pnr && (
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    Airline PNR Code
                  </span>
                  <div className="mt-1 font-mono text-2xl font-extrabold tracking-widest text-emerald-400">
                    {parsed.pnr}
                  </div>
                </div>
              )}

              {parsed.bookingRefId && (
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    System Booking Ref ID
                  </span>
                  <div className="mt-1 font-mono text-base font-semibold text-sky-300">
                    {parsed.bookingRefId}
                  </div>
                </div>
              )}

              {(parsed.bookingStatus || parsed.ticketStatus) && (
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400">
                    Current Status
                  </span>
                  <div className="mt-1.5">
                    {(() => {
                      const badge = getBookingStatusBadge(
                        parsed.ticketStatus || parsed.bookingStatus
                      );
                      return (
                        <span
                          className={`inline-block rounded-lg border px-2.5 py-1 text-xs font-semibold ${badge.style}`}
                        >
                          {badge.label}
                        </span>
                      );
                    })()}
                  </div>
                </div>
              )}

              {parsed.ttl && (
                <div className="border-t border-slate-800 pt-2.5 text-xs text-amber-300 sm:col-span-3">
                  <strong>Ticketing Time Limit (TTL):</strong> {parsed.ttl} (Is waqt se
                  pehle ticket issue karna zaroori hai)
                </div>
              )}
            </div>
          )}

          {parsed && Object.keys(parsed.fareObj).length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Fare &amp; Price Summary
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {parsed.fareObj.baseFare !== undefined && (
                  <div className="rounded-lg bg-slate-900 p-3">
                    <span className="text-[11px] text-slate-400">Base Fare</span>
                    <div className="mt-0.5 font-mono text-base font-semibold text-white">
                      {String(parsed.fareObj.currency || "PKR")}{" "}
                      {Number(parsed.fareObj.baseFare).toLocaleString()}
                    </div>
                  </div>
                )}
                {parsed.fareObj.tax !== undefined && (
                  <div className="rounded-lg bg-slate-900 p-3">
                    <span className="text-[11px] text-slate-400">Taxes &amp; Fees</span>
                    <div className="mt-0.5 font-mono text-base font-semibold text-amber-300">
                      {String(parsed.fareObj.currency || "PKR")}{" "}
                      {Number(parsed.fareObj.tax).toLocaleString()}
                    </div>
                  </div>
                )}
                {parsed.fareObj.total !== undefined && (
                  <div className="col-span-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 sm:col-span-1">
                    <span className="text-[11px] text-emerald-300">Total Payable</span>
                    <div className="mt-0.5 font-mono text-lg font-bold text-emerald-400">
                      {String(parsed.fareObj.currency || "PKR")}{" "}
                      {Number(parsed.fareObj.total).toLocaleString()}
                    </div>
                  </div>
                )}
              </div>

              {parsed.fareBreakup.length > 0 && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400">
                        <th className="py-2 pr-3">Passenger</th>
                        <th className="py-2 pr-3">Fare Basis</th>
                        <th className="py-2 pr-3">Base</th>
                        <th className="py-2 pr-3">Tax</th>
                        <th className="py-2 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {parsed.fareBreakup.map((row, i) => (
                        <tr key={i} className="text-slate-200">
                          <td className="py-2 pr-3 font-medium">
                            {String(row.paxName || row.paxType || "ADT")}{" "}
                            {row.paxCount ? `(x${row.paxCount})` : ""}
                          </td>
                          <td className="py-2 pr-3 font-mono text-slate-400">
                            {String(row.fareBasis || "-")}
                          </td>
                          <td className="py-2 pr-3 font-mono">
                            {String(row.baseFare || "0")}
                          </td>
                          <td className="py-2 pr-3 font-mono">
                            {String(row.tax || "0")}
                          </td>
                          <td className="py-2 text-right font-mono font-semibold text-emerald-300">
                            {String(row.currency || "")} {String(row.total || "0")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {parsed && parsed.validateSegments.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Flight Itinerary ({parsed.validateSegments.length} Segment)
              </h4>
              <div className="space-y-2.5">
                {parsed.validateSegments.map((sg, idx) => {
                  const segInfo = asRecord(sg.segInfo);
                  const flifo = asRecord(segInfo.flifo);
                  const dt = asRecord(segInfo.dateTime);
                  const bags = asArray(sg.baggageAllowance);

                  return (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-slate-900 p-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm font-bold text-white">
                          <span>
                            {String(flifo.depAirport || sg.originCity || "")}{" "}
                            {formatHHMM(String(dt.depTime || ""))}
                          </span>
                          <span className="text-sky-400">→</span>
                          <span>
                            {String(flifo.arrAirport || sg.destinationCity || "")}{" "}
                            {formatHHMM(String(dt.arrTime || ""))}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          Date: {String(dt.depDate || "-")} • Airline:{" "}
                          <strong className="text-slate-200">
                            {String(flifo.mktgAirline || "")}-{String(flifo.flightNo || "")}
                          </strong>{" "}
                          • Cabin: {String(flifo.cabin || "Y")} (Class{" "}
                          {String(flifo.rbd || "-")})
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {bags.map((b, bIdx) => (
                          <span
                            key={bIdx}
                            className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 text-[11px] text-sky-300"
                          >
                            {String(b.type || "Baggage")}: {String(b.value || "0")}{" "}
                            {String(b.unit || "KG")}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {parsed && parsed.retrieveOndPairs.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Booked Flight Segments
              </h4>
              <div className="space-y-2.5">
                {parsed.retrieveOndPairs.map((pair, pIdx) => {
                  const segs = asArray(pair.segments);
                  return segs.map((seg, sIdx) => (
                    <div
                      key={`${pIdx}-${sIdx}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-slate-900 p-3 text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-sm font-bold text-white">
                          <span>
                            {String(seg.depAirport || "")}{" "}
                            {formatHHMM(String(seg.depTime || ""))}
                          </span>
                          <span className="text-sky-400">→</span>
                          <span>
                            {String(seg.arrAirport || "")}{" "}
                            {formatHHMM(String(seg.arrTime || ""))}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {String(seg.depDate || "")} • Flight{" "}
                          <strong className="text-slate-200">
                            {String(seg.mktgAirline || "")}-{String(seg.flightNo || "")}
                          </strong>
                          {seg.airlineLocator
                            ? ` • Airline PNR: ${String(seg.airlineLocator)}`
                            : ""}
                        </div>
                      </div>
                      {seg.statusName && (
                        <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                          {String(seg.statusName)} ({String(seg.status || "")})
                        </span>
                      )}
                    </div>
                  ));
                })}
              </div>
            </div>
          )}

          {parsed && parsed.travelers.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Passengers &amp; E-Tickets ({parsed.travelers.length})
              </h4>
              <div className="space-y-2.5">
                {parsed.travelers.map((pax, idx) => {
                  const tickets = asArray(pax.eTickets);
                  return (
                    <div
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-900 p-3 text-xs"
                    >
                      <div>
                        <div className="text-sm font-semibold text-white">
                          {String(pax.salutation || "")} {String(pax.givenName || "")}{" "}
                          {String(pax.surName || "")}{" "}
                          <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                            {String(pax.paxType || "ADT")}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {pax.documentNumber
                            ? `Passport/Doc: ${String(pax.documentNumber)}`
                            : ""}
                          {pax.nationality ? ` • Nationality: ${String(pax.nationality)}` : ""}
                          {pax.birthDate ? ` • DOB: ${String(pax.birthDate)}` : ""}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {tickets.length > 0 ? (
                          tickets.map((t, tIdx) => (
                            <span
                              key={tIdx}
                              className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300"
                            >
                              {t.eTicketNumber
                                ? `E-Ticket: ${String(t.eTicketNumber)}`
                                : `Ticket: ${String(t.status || "Pending")}`}
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            Ticket Not Issued Yet
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {parsed &&
            (parsed.sealedToken ||
              Object.values(parsed.flags).some((v) => v !== undefined)) && (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                  Booking Capabilities &amp; Security Token
                </h4>
                <div className="flex flex-wrap gap-2 text-xs">
                  {parsed.sealedToken && (
                    <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-medium text-emerald-300">
                      ✓ Sealed Token Ready for Booking
                    </span>
                  )}
                  {parsed.flags.instantTicketing !== undefined && (
                    <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-slate-200">
                      Instant Ticketing:{" "}
                      <strong>{parsed.flags.instantTicketing ? "Yes" : "No"}</strong>
                    </span>
                  )}
                  {parsed.flags.bookOnHold !== undefined && (
                    <span className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-slate-200">
                      Hold Booking:{" "}
                      <strong>{parsed.flags.bookOnHold ? "Allowed" : "No"}</strong>
                    </span>
                  )}
                  {parsed.flags.addAncillaryBaggage && (
                    <span className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-sky-300">
                      + Extra Baggage Available
                    </span>
                  )}
                  {parsed.flags.addAncillaryMeal && (
                    <span className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-sky-300">
                      + Meal Selection Available
                    </span>
                  )}
                  {parsed.flags.addAncillarySeat && (
                    <span className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-sky-300">
                      + Seat Map Available
                    </span>
                  )}
                </div>
              </div>
            )}

          {parsed && (parsed.miniRules.length > 0 || parsed.airFareRules.length > 0) && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Fare Rules &amp; Penalties
              </h4>
              {parsed.miniRules.map((mr, mIdx) => {
                const cats = asArray(mr.category);
                return (
                  <div key={mIdx} className="mb-3 grid gap-2 sm:grid-cols-2">
                    {cats.map((c, cIdx) => (
                      <div
                        key={cIdx}
                        className="rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-white">
                            {String(c.desc || "Rule")}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                              c.allowed
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            {c.allowed ? "Allowed" : "Not Allowed"}
                          </span>
                        </div>
                        <div className="mt-1 text-slate-400">
                          Fee:{" "}
                          <strong className="text-amber-300">
                            {String(c.currency || "")} {String(c.amount || "0")}
                          </strong>{" "}
                          ({String(c.situation || "")})
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}

              {parsed.airFareRules.map((ruleGrp, rIdx) => {
                const details = asArray(ruleGrp.fareRuleDetails);
                return (
                  <div key={rIdx} className="space-y-2">
                    <div className="text-xs font-semibold text-sky-300">
                      Route: {String(ruleGrp.depAirport || "")} →{" "}
                      {String(ruleGrp.arrAirport || "")}
                    </div>
                    {details.slice(0, 6).map((d, dIdx) => (
                      <details
                        key={dIdx}
                        className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-xs"
                      >
                        <summary className="cursor-pointer font-semibold text-slate-200">
                          {String(d.ruleHead || "Rule Section")}
                        </summary>
                        <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap font-mono text-[11px] text-slate-400">
                          {String(d.ruleBody || "")}
                        </pre>
                      </details>
                    ))}
                  </div>
                );
              })}
            </div>
          )}

          {parsed && parsed.brands.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                Available Fare Brands ({parsed.brands.length})
              </h4>
              <div className="grid gap-3 sm:grid-cols-2">
                {parsed.brands.map((b, idx) => {
                  const inclusions = asRecord(b.inclusions);
                  return (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-800 bg-slate-900 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <span className="font-bold text-white">
                          {String(b.brandName || `Brand #${b.brandId}`)}
                        </span>
                        <span className="font-mono font-bold text-emerald-400">
                          {String(b.currency || "PKR")} {String(b.total || "0")}
                        </span>
                      </div>
                      <ul className="mt-2 space-y-1 text-[11px] text-slate-300">
                        {Object.entries(inclusions).map(([k, v]) => (
                          <li key={k} className="flex justify-between gap-2">
                            <span className="text-slate-400">{k}:</span>
                            <span className="text-right font-medium">{String(v)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {parsed && parsed.voidResults.length > 0 && (
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                Void Ticket Status
              </h4>
              {parsed.voidResults.map((vr, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg bg-slate-900 p-3 text-xs"
                >
                  <span className="font-mono text-white">
                    {String(vr.documentType || "E-Ticket")}:{" "}
                    {String(vr.documentNumber || "")}
                  </span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-300">
                    {String(vr.resultType || "Success")}
                  </span>
                </div>
              ))}
            </div>
          )}

          {parsed &&
            (parsed.supplierRemarks.length > 0 || parsed.fareErrors.length > 0) && (
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs">
                <h4 className="mb-2 font-bold uppercase tracking-wider text-slate-400">
                  Airline Remarks &amp; Notes
                </h4>
                <ul className="space-y-1 text-slate-300">
                  {parsed.supplierRemarks.map((rem, i) => (
                    <li key={`rem-${i}`} className="font-mono text-[11px] text-amber-200">
                      • {rem}
                    </li>
                  ))}
                  {parsed.fareErrors.map((fe, i) => (
                    <li key={`fe-${i}`} className="text-[11px] text-slate-400">
                      • [{String(fe.code || "INFO")}] {String(fe.errorMessage || "")}
                    </li>
                  ))}
                </ul>
              </div>
            )}

          <div className="border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => setShowRawExplorer((prev) => !prev)}
              className="text-xs font-medium text-sky-400 hover:underline"
            >
              {showRawExplorer ? "Hide Raw JSON" : "Inspect Complete Raw JSON"}
            </button>
            {showRawExplorer && (
              <pre className="mt-2 max-h-60 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
                {formattedRawJson}
              </pre>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end border-t border-slate-800 bg-slate-950 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-5 py-2 text-xs font-semibold text-white transition hover:bg-slate-700"
          >
            Close Window
          </button>
        </div>
      </div>
    </div>
  );
}