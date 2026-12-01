"use client";

import React, { useMemo, useState } from "react";
import { RestResult } from "../types/flight-api";
import {
  BookingSessionState,
  buildAncillaryFetchPayload,
  buildCreatePnrFromSession,
  buildDefaultEditablePassengers,
  buildValidateAncillaryFromCart,
  buildValidateWithSelectedBrands,
  EditablePassenger,
  SelectedBaggageItem,
  SelectedBrandItem,
  SelectedMealItem,
  SelectedSeatItem,
} from "../utils/bookingCrudHelpers";
import InteractiveResponseWorkbench from "./InteractiveResponseWorkbench";
import RestResponseModal from "./RestResponseModal";

interface RestBookingTabProps {
  restPath: string;
  onRestPathChange: (path: string) => void;
  restBody: string;
  onRestBodyChange: (body: string) => void;
  restLoading: boolean;
  restResult: RestResult | null;
  onSendRest: () => void;
  session: BookingSessionState;
  onUpdateSession: React.Dispatch<React.SetStateAction<BookingSessionState>>;
}

const SWAGGER_ENDPOINTS = [
  { label: "Get Brands", path: "/api/air/getBrands" },
  { label: "Validate Fare", path: "/api/air/validate" },
  { label: "Fare Rules", path: "/api/air/farerule" },
  { label: "Get Baggage", path: "/api/air/getBaggage" },
  { label: "Get Meal", path: "/api/air/getMeal" },
  { label: "Get Seat Map", path: "/api/air/getSeatMap" },
  { label: "Validate Ancillary", path: "/api/air/validateAncillary" },
  { label: "Create PNR (Book)", path: "/api/air/book" },
  { label: "Retrieve PNR", path: "/api/air/retrievePNR" },
  { label: "Update Passport", path: "/api/air/updatePassport" },
  { label: "Reprice Validate", path: "/api/air/repriceFlightValidate" },
  { label: "Update Fare", path: "/api/air/updateFare" },
  { label: "Update Ancillary", path: "/api/air/updateAncillary" },
  { label: "Issue Ticket", path: "/api/air/issueTicket" },
  { label: "Void Ticket", path: "/api/air/void" },
  { label: "Cancel PNR", path: "/api/air/cancel" },
];

export default function RestBookingTab({
  restPath,
  onRestPathChange,
  restBody,
  onRestBodyChange,
  restLoading,
  restResult,
  onSendRest,
  session,
  onUpdateSession,
}: RestBookingTabProps) {
  const [isSummaryModalOpen, setIsSummaryModalOpen] = useState(false);
  const [showPassengerEditor, setShowPassengerEditor] = useState(true);
  const [instantIssue, setInstantIssue] = useState(false);
  const [paxOverrides, setPaxOverrides] = useState<
    Record<string, Partial<EditablePassenger>>
  >({});

  // Merge default generated passengers with user edits (no useEffect setState needed)
  const editablePassengers = useMemo(() => {
    const defaults = buildDefaultEditablePassengers(
      session.adt,
      session.chd,
      session.inf
    );
    return defaults.map((p) => ({
      ...p,
      ...(paxOverrides[p.code] || {}),
    }));
  }, [session.adt, session.chd, session.inf, paxOverrides]);

  const handlePassengerFieldChange = (
    code: string,
    field: keyof EditablePassenger,
    value: string
  ) => {
    setPaxOverrides((prev) => ({
      ...prev,
      [code]: {
        ...(prev[code] || {}),
        [field]: value,
      },
    }));
  };

  const handleSelectBrand = (brand: SelectedBrandItem) => {
    onUpdateSession((prev) => ({
      ...prev,
      selectedBrands: {
        ...prev.selectedBrands,
        [brand.ondID]: brand,
      },
    }));
  };

  const handleAddBaggage = (item: SelectedBaggageItem) => {
    onUpdateSession((prev) => ({
      ...prev,
      baggageCart: [
        ...prev.baggageCart.filter(
          (x) =>
            !(
              x.ondID === item.ondID &&
              x.segID === item.segID &&
              x.paxCode === item.paxCode
            )
        ),
        item,
      ],
    }));
  };

  const handleRemoveBaggage = (index: number) => {
    onUpdateSession((prev) => ({
      ...prev,
      baggageCart: prev.baggageCart.filter((_, i) => i !== index),
    }));
  };

  const handleAddMeal = (item: SelectedMealItem) => {
    onUpdateSession((prev) => ({
      ...prev,
      mealCart: [
        ...prev.mealCart.filter(
          (x) =>
            !(
              x.ondID === item.ondID &&
              x.segID === item.segID &&
              x.paxCode === item.paxCode
            )
        ),
        item,
      ],
    }));
  };

  const handleRemoveMeal = (index: number) => {
    onUpdateSession((prev) => ({
      ...prev,
      mealCart: prev.mealCart.filter((_, i) => i !== index),
    }));
  };

  const handleAddSeat = (item: SelectedSeatItem) => {
    onUpdateSession((prev) => ({
      ...prev,
      seatCart: [
        ...prev.seatCart.filter(
          (x) =>
            !(
              x.ondID === item.ondID &&
              x.segID === item.segID &&
              x.paxCode === item.paxCode
            )
        ),
        item,
      ],
    }));
  };

  const handleRemoveSeat = (index: number) => {
    onUpdateSession((prev) => ({
      ...prev,
      seatCart: prev.seatCart.filter((_, i) => i !== index),
    }));
  };

  const handleClearAncillaries = () => {
    onUpdateSession((prev) => ({
      ...prev,
      selectedBrands: {},
      baggageCart: [],
      mealCart: [],
      seatCart: [],
    }));
  };

  const handleBuildValidateFromBrands = () => {
    const payload = buildValidateWithSelectedBrands(session);
    onRestPathChange("/api/air/validate");
    onRestBodyChange(JSON.stringify(payload, null, 2));
  };

  const handleFetchAncillary = (
    path: "/api/air/getBaggage" | "/api/air/getMeal" | "/api/air/getSeatMap",
    command: "FlightBaggageAncillaryRQ" | "FlightMealAncillaryRQ" | "FlightSeatAncillaryRQ",
    reqKey: "flightBaggageRequest" | "flightMealRequest" | "flightSeatRequest"
  ) => {
    const payload = buildAncillaryFetchPayload(
      session,
      command,
      reqKey,
      editablePassengers
    );
    onRestPathChange(path);
    onRestBodyChange(JSON.stringify(payload, null, 2));
  };

  const handleBuildValidateAncillary = () => {
    const payload = buildValidateAncillaryFromCart(session, editablePassengers);
    onRestPathChange("/api/air/validateAncillary");
    onRestBodyChange(JSON.stringify(payload, null, 2));
  };

  const handleBuildCreatePnr = () => {
    const payload = buildCreatePnrFromSession(
      session,
      editablePassengers,
      instantIssue
    );
    onRestPathChange("/api/air/book");
    onRestBodyChange(JSON.stringify(payload, null, 2));
  };

  const handlePnrOperation = (
    op: "retrieve" | "passport" | "reprice" | "updateFare" | "issue" | "void" | "cancel"
  ) => {
    const baseReq = {
      service: "FlightRQ",
      supplierCodes: [session.supplierCode],
      node: session.node,
      selectCredential: session.selectCredential,
    };

    if (op === "retrieve") {
      onRestPathChange("/api/air/retrievePNR");
      onRestBodyChange(
        JSON.stringify(
          {
            request: {
              ...baseReq,
              content: {
                command: "FlightRetrieveBookingRQ",
                supplierSpecific: session.supplierSpecific,
                tripDetailRQ: { bookingRefId: session.bookingRefId },
              },
            },
          },
          null,
          2
        )
      );
    } else if (op === "passport") {
      onRestPathChange("/api/air/updatePassport");
      onRestBodyChange(
        JSON.stringify(
          {
            request: {
              ...baseReq,
              content: {
                command: "FlightUpdatePassportRQ",
                supplierSpecific: session.supplierSpecific,
                updatePnrRQ: {
                  bookingRefId: session.bookingRefId,
                  travelerInfo: editablePassengers.map((p) => ({
                    paxType: p.paxType,
                    gender: p.gender,
                    salutation: p.salutation,
                    givenName: p.givenName,
                    surName: p.surName,
                    birthDate: p.birthDate,
                    docType: "1",
                    docID: p.documentNumber,
                    expiryDate: p.expiryDate,
                    nationality: p.nationality,
                  })),
                },
              },
            },
          },
          null,
          2
        )
      );
    } else if (op === "reprice") {
      onRestPathChange("/api/air/repriceFlightValidate");
      onRestBodyChange(
        JSON.stringify(
          {
            request: {
              ...baseReq,
              content: {
                command: "RepriceFlightValidateRQ",
                repriceFlightValidateRequest: {
                  bookingRefId: session.bookingRefId,
                  brandReprice: false,
                  adt: session.adt,
                  chd: session.chd,
                  inf: session.inf,
                  segmentGroup: session.segmentGroup,
                  tripType: session.tripType,
                  from: "DXB",
                  to: "JNB",
                },
                supplierSpecific: [session.supplierSpecific],
              },
            },
          },
          null,
          2
        )
      );
    } else if (op === "updateFare") {
      onRestPathChange("/api/air/updateFare");
      onRestBodyChange(
        JSON.stringify(
          {
            request: {
              ...baseReq,
              content: {
                command: "FlightUpdateFareRQ",
                updateFareRequest: {
                  bookingRefId: session.bookingRefId,
                  brandReprice: false,
                  sealed: session.sealedToken,
                },
                supplierSpecific: session.supplierSpecific,
              },
            },
          },
          null,
          2
        )
      );
    } else if (op === "issue") {
      onRestPathChange("/api/air/issueTicket");
      onRestBodyChange(
        JSON.stringify(
          {
            request: {
              ...baseReq,
              content: {
                command: "FlightIssueTicketRQ",
                issueTicketRQ: {
                  bookingRefId: session.bookingRefId,
                  paymentMode: 7,
                },
                supplierSpecific: session.supplierSpecific,
              },
            },
          },
          null,
          2
        )
      );
    } else if (op === "void") {
      onRestPathChange("/api/air/void");
      onRestBodyChange(
        JSON.stringify(
          {
            request: {
              ...baseReq,
              content: {
                command: "TicketCancelRQ",
                airVoidDocumentReq: {
                  bookingRefId: session.bookingRefId,
                  voidDocumentInfo:
                    session.eTicketNumbers.length > 0
                      ? session.eTicketNumbers.map((n) => ({ documentNumber: n }))
                      : [{ documentNumber: "PASTE_ETICKET_NUMBER" }],
                },
                supplierSpecific: session.supplierSpecific,
              },
            },
          },
          null,
          2
        )
      );
    } else if (op === "cancel") {
      onRestPathChange("/api/air/cancel");
      onRestBodyChange(
        JSON.stringify(
          {
            request: {
              ...baseReq,
              content: {
                command: "FlightCancelPnrRQ",
                cancelPnrRQ: {
                  bookingRefId: session.bookingRefId,
                },
                supplierSpecific: session.supplierSpecific,
              },
            },
          },
          null,
          2
        )
      );
    }
  };

  return (
    <>
      {/* Persistent Session State & CRUD Workflow Bar */}
      <div className="mb-5 space-y-3 rounded-xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-white">Active CRUD Session:</span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-sky-300">
              Supplier #{session.supplierCode}
            </span>
            <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-slate-300">
              Pax: {session.adt}A {session.chd}C {session.inf}I
            </span>
            {Object.values(session.selectedBrands).map((b) => (
              <span
                key={b.ondID}
                className="rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-300"
              >
                Leg {b.ondID + 1}: {b.brandName}
              </span>
            ))}
            {session.pnr && (
              <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono font-bold text-emerald-300">
                PNR: {session.pnr} ({session.bookingRefId})
              </span>
            )}
            {session.eTicketNumbers.length > 0 && (
              <span className="rounded bg-sky-500/20 px-2 py-0.5 font-mono font-semibold text-sky-300">
                Tickets: {session.eTicketNumbers.join(", ")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowPassengerEditor((prev) => !prev)}
              className="text-[11px] font-semibold text-sky-400 hover:underline"
            >
              {showPassengerEditor ? "Hide Passenger Editor" : "Edit Passengers"}
            </button>
            <button
              type="button"
              onClick={handleClearAncillaries}
              className="text-[11px] text-slate-400 hover:text-rose-300"
            >
              Reset Cart
            </button>
          </div>
        </div>

        {/* 1-Click CRUD Action Buttons */}
        <div className="flex flex-wrap gap-1.5">
          {session.sealedToken && (
            <>
              <button
                type="button"
                onClick={() =>
                  handleFetchAncillary(
                    "/api/air/getSeatMap",
                    "FlightSeatAncillaryRQ",
                    "flightSeatRequest"
                  )
                }
                className="rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
              >
                1. + Get Seat Map
              </button>
              <button
                type="button"
                onClick={() =>
                  handleFetchAncillary(
                    "/api/air/getMeal",
                    "FlightMealAncillaryRQ",
                    "flightMealRequest"
                  )
                }
                className="rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
              >
                2. + Get Meal
              </button>
              <button
                type="button"
                onClick={() =>
                  handleFetchAncillary(
                    "/api/air/getBaggage",
                    "FlightBaggageAncillaryRQ",
                    "flightBaggageRequest"
                  )
                }
                className="rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-sky-500/25"
              >
                3. + Get Baggage
              </button>
              {(session.seatCart.length > 0 ||
                session.mealCart.length > 0 ||
                session.baggageCart.length > 0) && (
                <button
                  type="button"
                  onClick={handleBuildValidateAncillary}
                  className="rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-500"
                >
                  4. Validate Ancillaries ({session.seatCart.length}S /{" "}
                  {session.mealCart.length}M / {session.baggageCart.length}B)
                </button>
              )}
              <button
                type="button"
                onClick={handleBuildCreatePnr}
                className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                5. Create PNR (Book) →
              </button>
            </>
          )}

          {session.bookingRefId && (
            <>
              <button
                type="button"
                onClick={() => handlePnrOperation("retrieve")}
                className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
              >
                Retrieve PNR
              </button>
              <button
                type="button"
                onClick={() => handlePnrOperation("passport")}
                className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
              >
                Update Passport
              </button>
              <button
                type="button"
                onClick={() => handlePnrOperation("reprice")}
                className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/25"
              >
                Reprice Validate
              </button>
              <button
                type="button"
                onClick={() => handlePnrOperation("updateFare")}
                className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs text-amber-200 hover:bg-amber-500/25"
              >
                Update Fare
              </button>
              <button
                type="button"
                onClick={() => handlePnrOperation("issue")}
                className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Issue Ticket
              </button>
              <button
                type="button"
                onClick={() => handlePnrOperation("void")}
                className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/25"
              >
                Void Ticket
              </button>
              <button
                type="button"
                onClick={() => handlePnrOperation("cancel")}
                className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs text-rose-200 hover:bg-rose-500/25"
              >
                Cancel PNR
              </button>
            </>
          )}
        </div>

        {/* Visual Passenger Editor Panel (For Create PNR & Update Passport) */}
        {showPassengerEditor && session.sealedToken && (
          <div className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-sky-300">
                Edit Passenger Details (Auto-applied to Create PNR)
              </span>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
                  <input
                    type="checkbox"
                    checked={instantIssue}
                    onChange={(e) => setInstantIssue(e.target.checked)}
                    className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                  />
                  Instant Issue Ticket (issue: true)
                </label>

                <button
                  type="button"
                  onClick={handleBuildCreatePnr}
                  className="rounded-md bg-emerald-600 px-3 py-1 font-semibold text-white hover:bg-emerald-500"
                >
                  Apply Edits &amp; Build Book Payload
                </button>
              </div>
            </div>

            <div className="grid gap-2.5 md:grid-cols-2">
              {editablePassengers.map((pax) => (
                <div
                  key={pax.code}
                  className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/90 p-2.5"
                >
                  <div className="flex items-center justify-between font-semibold text-amber-300">
                    <span>
                      {pax.code} ({pax.paxType})
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Dates: DD-MM-YYYY
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <select
                      value={pax.salutation}
                      onChange={(e) =>
                        handlePassengerFieldChange(pax.code, "salutation", e.target.value)
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
                    >
                      <option value="Mr">Mr</option>
                      <option value="Mrs">Mrs</option>
                      <option value="Ms">Ms</option>
                      <option value="Miss">Miss</option>
                      <option value="Mstr">Mstr</option>
                    </select>
                    <input
                      type="text"
                      placeholder="First Name"
                      value={pax.givenName}
                      onChange={(e) =>
                        handlePassengerFieldChange(pax.code, "givenName", e.target.value)
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                    />
                    <input
                      type="text"
                      placeholder="Last Name"
                      value={pax.surName}
                      onChange={(e) =>
                        handlePassengerFieldChange(pax.code, "surName", e.target.value)
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-white"
                    />
                    <select
                      value={pax.gender}
                      onChange={(e) =>
                        handlePassengerFieldChange(pax.code, "gender", e.target.value)
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-white"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    <input
                      type="text"
                      placeholder="DOB DD-MM-YYYY"
                      value={pax.birthDate}
                      onChange={(e) =>
                        handlePassengerFieldChange(pax.code, "birthDate", e.target.value)
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-white"
                    />
                    <input
                      type="text"
                      placeholder="Passport No"
                      value={pax.documentNumber}
                      onChange={(e) =>
                        handlePassengerFieldChange(
                          pax.code,
                          "documentNumber",
                          e.target.value
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-white"
                    />
                    <input
                      type="text"
                      placeholder="Expiry DD-MM-YYYY"
                      value={pax.expiryDate}
                      onChange={(e) =>
                        handlePassengerFieldChange(pax.code, "expiryDate", e.target.value)
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-white"
                    />
                    <input
                      type="text"
                      maxLength={2}
                      placeholder="Nat (PK)"
                      value={pax.nationality}
                      onChange={(e) =>
                        handlePassengerFieldChange(
                          pax.code,
                          "nationality",
                          e.target.value.toUpperCase()
                        )
                      }
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] uppercase text-white"
                    />
                  </div>

                  {pax.code === "AD1" && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="email"
                        placeholder="Lead Email"
                        value={pax.email}
                        onChange={(e) =>
                          handlePassengerFieldChange(pax.code, "email", e.target.value)
                        }
                        className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-white"
                      />
                      <input
                        type="text"
                        placeholder="Lead Phone"
                        value={pax.phone}
                        onChange={(e) =>
                          handlePassengerFieldChange(pax.code, "phone", e.target.value)
                        }
                        className="rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] text-white"
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/60 p-5">
          <h2 className="text-base font-semibold text-white">
            Swagger REST Endpoints (https://pp-api.aiqs.link)
          </h2>

          <div className="flex flex-wrap gap-1.5">
            {SWAGGER_ENDPOINTS.map((preset) => (
              <button
                key={preset.path}
                onClick={() => onRestPathChange(preset.path)}
                className={`rounded-md border px-2 py-1 text-[11px] transition ${
                  restPath === preset.path
                    ? "border-sky-500 bg-sky-500/20 font-semibold text-sky-300"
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

          <InteractiveResponseWorkbench
            restResult={restResult}
            session={session}
            onSelectBrand={handleSelectBrand}
            onAddBaggage={handleAddBaggage}
            onRemoveBaggage={handleRemoveBaggage}
            onAddMeal={handleAddMeal}
            onRemoveMeal={handleRemoveMeal}
            onAddSeat={handleAddSeat}
            onRemoveSeat={handleRemoveSeat}
            onBuildValidateFromBrands={handleBuildValidateFromBrands}
            onBuildValidateAncillary={handleBuildValidateAncillary}
          />

          <pre className="h-120 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-300">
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