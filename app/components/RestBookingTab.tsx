"use client";

import React, { useState } from "react";
import { RestResult } from "../types/flight-api";
import RestResponseModal from "./RestResponseModal";

interface RestBookingTabProps {
  restPath: string;
  onRestPathChange: (path: string) => void;
  restBody: string;
  onRestBodyChange: (body: string) => void;
  restLoading: boolean;
  restResult: RestResult | null;
  onSendRest: () => void;
}

const SWAGGER_ENDPOINTS = [
  { label: "1. Validate Fare", path: "/api/air/validate" },
  { label: "2. Fare Rules", path: "/api/air/farerule" },
  { label: "3. Get Brands", path: "/api/air/getBrands" },
  { label: "4. Create PNR (Book)", path: "/api/air/book" },
  { label: "5. Retrieve PNR", path: "/api/air/retrievePNR" },
  { label: "6. Issue Ticket", path: "/api/air/issueTicket" },
  { label: "7. Cancel PNR", path: "/api/air/cancel" },
];

export default function RestBookingTab({
  restPath,
  onRestPathChange,
  restBody,
  onRestBodyChange,
  restLoading,
  restResult,
  onSendRest,
}: RestBookingTabProps) {
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);

  const validateInfo = React.useMemo(() => {
    if (!restResult?.ok || typeof restResult.data !== "object" || restResult.data === null) {
      return null;
    }
    const root = restResult.data as Record<string, unknown>;
    const resp = (root.response as Record<string, unknown>) || {};
    const content = (resp.content as Record<string, unknown>) || {};
    const vfr = (content.validateFareResponse as Record<string, unknown>) || {};
    const sealed = typeof vfr.sealed === "string" ? vfr.sealed : "";
    if (!sealed) return null;

    return {
      sealed,
      supplierCode: Number(resp.supplierCode || 2),
      node: (resp.node as Record<string, unknown>) || { agencyCode: "CLI_11300" },
      selectCredential: (resp.selectCredential as Record<string, unknown>) || {},
      supplierSpecific: (content.supplierSpecific as Record<string, unknown>) || {},
      fare: (vfr.fare as Record<string, unknown>) || {},
      paxQuantity: (vfr.paxQuantity as Record<string, unknown>) || {
        adt: 1,
        chd: 0,
        inf: 0,
      },
      tripType: String(vfr.tripType || "O"),
      segmentGroup: Array.isArray(vfr.segmentGroup)
        ? (vfr.segmentGroup as Array<Record<string, unknown>>)
        : [],
    };
  }, [restResult]);

  const handleBuildBookPayloadFromValidate = () => {
    if (!validateInfo) return;

    const ondPairs = validateInfo.segmentGroup.map((sg) => {
      const segInfo = (sg.segInfo as Record<string, unknown>) || {};
      const flifo = (segInfo.flifo as Record<string, unknown>) || {};
      const dt = (segInfo.dateTime as Record<string, unknown>) || {};

      return {
        originCity: String(sg.originCity || flifo.depAirport || ""),
        destinationCity: String(sg.destinationCity || flifo.arrAirport || ""),
        duration: String(flifo.duration || "0200"),
        segments: [
          {
            fareBasis: String(sg.fareBasis || ""),
            depDate: String(dt.depDate || ""),
            depTime: String(dt.depTime || ""),
            arrDate: String(dt.arrDate || ""),
            arrTime: String(dt.arrTime || ""),
            depAirport: String(flifo.depAirport || sg.originCity || ""),
            arrAirport: String(flifo.arrAirport || sg.destinationCity || ""),
            mktgAirline: String(flifo.mktgAirline || ""),
            operAirline: String(flifo.operAirline || ""),
            issuingAirline: String(flifo.issuingAirline || ""),
            flightNo: String(flifo.flightNo || ""),
            cabin: String(flifo.cabin || "Y"),
            rbd: String(flifo.rbd || "Y"),
            stopQuantity: Number(sg.stops || 0),
          },
        ],
      };
    });

    const bookPayload = {
      request: {
        service: "FlightRQ",
        supplierCodes: [validateInfo.supplierCode],
        node: validateInfo.node,
        content: {
          command: "FlightBookRQ",
          supplierSpecific: validateInfo.supplierSpecific,
          bookFlightRQ: {
            sealed: validateInfo.sealed,
            adt: Number(validateInfo.paxQuantity.adt || 1),
            chd: Number(validateInfo.paxQuantity.chd || 0),
            inf: Number(validateInfo.paxQuantity.inf || 0),
            tripType: validateInfo.tripType,
            fare: validateInfo.fare,
            ondPairs,
            travelerInfo: [
              {
                paxType: "ADT",
                gender: "Male",
                salutation: "Mr",
                givenName: "Muhammad",
                surName: "Ali",
                birthDate: "15-05-1992",
                docType: "1",
                documentNumber: "AB1234567",
                docIssueCountry: "PK",
                expiryDate: "15-05-2030",
                nationality: "PK",
                leadPax: true,
                contact: {
                  emailList: [
                    {
                      emailId: "info@flywonder.pk",
                      emailType: { id: 1, name: "Personal" },
                    },
                  ],
                  phoneList: [
                    {
                      number: "3001234567",
                      phoneType: { id: 1, name: "Mobile" },
                    },
                  ],
                },
              },
            ],
            paymentMode: 7,
            issue: false,
            paymentCard: null,
          },
        },
        selectCredential: validateInfo.selectCredential,
      },
    };

    onRestPathChange("/api/air/book");
    onRestBodyChange(JSON.stringify(bookPayload, null, 2));
  };

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h2 className="text-base font-semibold text-white">
            Swagger REST Endpoints (https://pp-api.aiqs.link)
          </h2>
          <p className="text-xs text-slate-400">
            Step 2 mein kisi flight card par{" "}
            <strong className="text-sky-400">Validate Fare (Step 3)</strong> click karein,
            phir yahan <strong className="text-amber-300">Send POST</strong> dabayein.
          </p>

          <div className="flex flex-wrap gap-1.5">
            {SWAGGER_ENDPOINTS.map((preset) => (
              <button
                key={preset.path}
                onClick={() => onRestPathChange(preset.path)}
                className={`rounded-md border px-2.5 py-1 text-xs transition ${
                  restPath === preset.path
                    ? "border-sky-500 bg-sky-500/20 text-sky-300"
                    : "border-slate-700 bg-slate-800 text-slate-300 hover:border-sky-500"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <span className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs font-semibold text-emerald-400">
              POST
            </span>
            <input
              type="text"
              value={restPath}
              onChange={(e) => onRestPathChange(e.target.value)}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Request JSON Payload</label>
            <textarea
              rows={14}
              value={restBody}
              onChange={(e) => onRestBodyChange(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-sky-200 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <button
            onClick={onSendRest}
            disabled={restLoading}
            className="w-full rounded-lg bg-linear-to-r from-amber-500 to-orange-600 py-2.5 text-sm font-semibold text-white shadow hover:from-amber-400 hover:to-orange-500 disabled:opacity-50"
          >
            {restLoading ? "Sending Request..." : `Send POST to ${restPath}`}
          </button>
        </div>

        <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-white">REST API Response</h3>
            <div className="flex flex-wrap items-center gap-2">
              {restResult && (
                <button
                  type="button"
                  onClick={() => setIsSummaryModalOpen(true)}
                  className="rounded-md bg-sky-600 px-3 py-1 text-xs font-semibold text-white shadow hover:bg-sky-500"
                >
                  Visual UI View
                </button>
              )}
              {validateInfo && (
                <button
                  type="button"
                  onClick={handleBuildBookPayloadFromValidate}
                  className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Use Sealed Token → Book PNR
                </button>
              )}
              {restResult && (
                <span
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold ${
                    restResult.ok
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  HTTP {restResult.status} • {restResult.durationMs}ms
                </span>
              )}
            </div>
          </div>

          <pre className="h-127.5 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-300">
            {restResult
              ? JSON.stringify(restResult, null, 2)
              : "// Click 'Send POST' to inspect Validate / Book / RetrievePNR response..."}
          </pre>
        </div>
      </div>

      <RestResponseModal
        isOpen={isSummaryModalOpen}
        onClose={() => setIsSummaryModalOpen(false)}
        restResult={restResult}
        endpointPath={restPath}
      />
    </>
  );
}