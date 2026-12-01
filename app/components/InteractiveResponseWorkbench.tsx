"use client";

import React, { useMemo, useState } from "react";
import { RestResult } from "../types/flight-api";
import {
  asArray,
  asRecord,
  BookingSessionState,
  SelectedBaggageItem,
  SelectedBrandItem,
  SelectedMealItem,
  SelectedSeatItem,
} from "../utils/bookingCrudHelpers";

interface InteractiveResponseWorkbenchProps {
  restResult: RestResult | null;
  session: BookingSessionState;
  onSelectBrand: (brand: SelectedBrandItem) => void;
  onAddBaggage: (item: SelectedBaggageItem) => void;
  onRemoveBaggage: (index: number) => void;
  onAddMeal: (item: SelectedMealItem) => void;
  onRemoveMeal: (index: number) => void;
  onAddSeat: (item: SelectedSeatItem) => void;
  onRemoveSeat: (index: number) => void;
  onBuildValidateFromBrands: () => void;
  onBuildValidateAncillary: () => void;
}

export default function InteractiveResponseWorkbench({
  restResult,
  session,
  onSelectBrand,
  onAddBaggage,
  onRemoveBaggage,
  onAddMeal,
  onRemoveMeal,
  onAddSeat,
  onRemoveSeat,
  onBuildValidateFromBrands,
  onBuildValidateAncillary,
}: InteractiveResponseWorkbenchProps) {
  const [targetPaxCode, setTargetPaxCode] = useState("AD1");
  const [seatSearch, setSeatSearch] = useState("");

  const availablePaxCodes = useMemo(() => {
    const codes: string[] = [];
    for (let i = 1; i <= Math.max(1, session.adt); i++) codes.push(`AD${i}`);
    for (let i = 1; i <= session.chd; i++) codes.push(`CH${i}`);
    for (let i = 1; i <= session.inf; i++) codes.push(`IN${i}`);
    return codes;
  }, [session.adt, session.chd, session.inf]);

  const parsedInteractive = useMemo(() => {
    if (!restResult?.ok || typeof restResult.data !== "object" || restResult.data === null) {
      return null;
    }
    const root = asRecord(restResult.data);
    const resp = asRecord(root.response);
    const content = asRecord(resp.content);

    const brandRS = asRecord(content.brandResponse);
    const brands = asArray(brandRS.brands);

    const bagRS = asRecord(content.flightBaggageResponse);
    const bagGroups = asArray(bagRS.onDBaggageDetailsResponse);

    const mealRS = asRecord(content.flightMealResponse);
    const mealGroups = asArray(mealRS.mealDetailsResponse);

    const seatRS = asRecord(content.flightSeatResponse);
    const seatDetails = asArray(seatRS.seatDetailsResponse);

    const flatSeats: Array<{
      ondID: number;
      segID: number;
      seatDesignator: string;
      paxCode: string;
      charge: string;
      currency: string;
      sealed: string;
      supplerSpecific?: Record<string, unknown>;
    }> = [];

    seatDetails.forEach((sd) => {
      const ondID = Number(sd.ondID ?? 0);
      const segInfo = asRecord(sd.segInfo);
      const segID = Number(segInfo.segID ?? 0);
      asArray(sd.decks).forEach((deck) => {
        asArray(deck.cabins).forEach((cabin) => {
          asArray(cabin.rows).forEach((row) => {
            asArray(row.seats).forEach((seatObj) => {
              const designator = String(seatObj.seat || "");
              asArray(seatObj.travelerPricing).forEach((tp) => {
                if (
                  String(tp.status || "").toLowerCase() === "available" &&
                  tp.sealed
                ) {
                  flatSeats.push({
                    ondID,
                    segID,
                    seatDesignator: designator,
                    paxCode: String(tp.paxCode || "AD1"),
                    charge: String(tp.charge ?? "0"),
                    currency: String(tp.currency || "PKR"),
                    sealed: String(tp.sealed),
                    supplerSpecific:
                      Object.keys(asRecord(tp.supplerSpecific)).length > 0
                        ? asRecord(tp.supplerSpecific)
                        : undefined,
                  });
                }
              });
            });
          });
        });
      });
    });

    return {
      brands,
      bagGroups,
      mealGroups,
      flatSeats,
    };
  }, [restResult]);

  const hasCartItems =
    session.baggageCart.length > 0 ||
    session.mealCart.length > 0 ||
    session.seatCart.length > 0;

  const hasResponseOptions =
    parsedInteractive &&
    (parsedInteractive.brands.length > 0 ||
      parsedInteractive.bagGroups.length > 0 ||
      parsedInteractive.mealGroups.length > 0 ||
      parsedInteractive.flatSeats.length > 0);

  if (!hasResponseOptions && !hasCartItems) return null;

  const filteredSeats = (parsedInteractive?.flatSeats || [])
    .filter((s) => s.paxCode === targetPaxCode)
    .filter((s) =>
      seatSearch.trim()
        ? s.seatDesignator.toLowerCase().includes(seatSearch.trim().toLowerCase())
        : true
    )
    .slice(0, 36);

  return (
    <div className="mb-3 space-y-3 rounded-xl border border-sky-500/40 bg-sky-950/20 p-3.5 text-xs">
      {/* BRANDS PICKER */}
      {parsedInteractive && parsedInteractive.brands.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-amber-300">
              Select Fare Brand Per Leg (Click to Pick):
            </span>
            {Object.keys(session.selectedBrands).length > 0 && (
              <button
                type="button"
                onClick={onBuildValidateFromBrands}
                className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                Apply Brands → Validate Fare
              </button>
            )}
          </div>

          <div className="grid max-h-48 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {parsedInteractive.brands.map((b, idx) => {
              const ondID = Number(b.ondID ?? 0);
              const brandId = String(b.brandId || "");
              const brandName = String(b.brandName || `Brand ${brandId}`);
              const total = Number(b.total || 0);
              const currency = String(b.currency || "PKR");
              const inclusions = asRecord(b.inclusions);
              const isSelected = session.selectedBrands[ondID]?.brandId === brandId;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    onSelectBrand({
                      ondID,
                      brandId,
                      brandName,
                      total,
                      currency,
                      supplierSpecific: asRecord(b.supplierSpecific),
                    })
                  }
                  className={`rounded-lg border p-2.5 text-left transition ${
                    isSelected
                      ? "border-amber-400 bg-amber-500/20 text-white"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-500/50"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span>
                      Leg {ondID + 1}: {brandName}
                    </span>
                    <span className="font-mono text-emerald-400">
                      {currency} {total.toLocaleString()}
                    </span>
                  </div>
                  <div className="mt-1 text-[10px] text-slate-400">
                    Bag: {String(inclusions["CheckIn Baggage"] || "-")} • Hand:{" "}
                    {String(inclusions["Hand Baggage"] || "-")}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* BAGGAGE PICKER */}
      {parsedInteractive && parsedInteractive.bagGroups.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-sky-300">
              Select Extra Baggage (Assign to Passenger):
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">Pax:</span>
              <select
                value={targetPaxCode}
                onChange={(e) => setTargetPaxCode(e.target.value)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs text-white"
              >
                {availablePaxCodes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
            {parsedInteractive.bagGroups.map((grp, gIdx) => {
              const ondID = Number(grp.ondID ?? 0);
              const segInfoArr = asArray(grp.segInfo);
              const segID = Number(
                segInfoArr[0]?.segID ?? asRecord(grp.segInfo).segID ?? 0
              );
              const bagList = asArray(grp.baggage);

              return (
                <div key={gIdx} className="space-y-1">
                  <div className="text-[10px] font-semibold text-slate-400">
                    Leg {ondID + 1} (Seg {segID + 1}):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {bagList.map((bag, bIdx) => (
                      <button
                        key={bIdx}
                        type="button"
                        onClick={() =>
                          onAddBaggage({
                            ondID,
                            segID,
                            paxCode: targetPaxCode,
                            code: String(bag.code || ""),
                            description: String(bag.description || bag.code || ""),
                            charge: Number(bag.charge || 0),
                            currency: String(bag.currency || "PKR"),
                            value: Number(bag.value || 0),
                            unit: String(bag.unit || "KG"),
                            sealed: String(bag.sealed || ""),
                            supplerSpecific:
                              Object.keys(asRecord(bag.supplerSpecific)).length > 0
                                ? asRecord(bag.supplerSpecific)
                                : undefined,
                          })
                        }
                        className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 hover:border-sky-400 hover:bg-sky-500/20"
                      >
                        + {String(bag.description || bag.code)} ({String(bag.currency)}{" "}
                        {String(bag.charge)}) → {targetPaxCode}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MEALS PICKER */}
      {parsedInteractive && parsedInteractive.mealGroups.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-sky-300">
              Select Meals (Assign to Passenger):
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400">Pax:</span>
              <select
                value={targetPaxCode}
                onChange={(e) => setTargetPaxCode(e.target.value)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs text-white"
              >
                {availablePaxCodes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
            {parsedInteractive.mealGroups.map((grp, gIdx) => {
              const ondID = Number(grp.ondID ?? 0);
              const segID = Number(asRecord(grp.segInfo).segID ?? 0);
              const meals = asArray(grp.meal);

              return (
                <div key={gIdx} className="space-y-1">
                  <div className="text-[10px] font-semibold text-slate-400">
                    Leg {ondID + 1}:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {meals.map((meal, mIdx) => (
                      <button
                        key={mIdx}
                        type="button"
                        onClick={() =>
                          onAddMeal({
                            ondID,
                            segID,
                            paxCode: targetPaxCode,
                            code: String(meal.code || ""),
                            name: String(meal.name || meal.code || ""),
                            description: String(
                              meal.description || meal.name || meal.code || ""
                            ),
                            charge: Number(meal.charge || 0),
                            currency: String(meal.currency || "PKR"),
                            sealed: String(meal.sealed || ""),
                            supplerSpecific:
                              Object.keys(asRecord(meal.supplerSpecific)).length > 0
                                ? asRecord(meal.supplerSpecific)
                                : undefined,
                          })
                        }
                        className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-200 hover:border-amber-400 hover:bg-amber-500/20"
                      >
                        + {String(meal.name || meal.code)} ({String(meal.currency)}{" "}
                        {String(meal.charge)}) → {targetPaxCode}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SEAT MAP PICKER */}
      {parsedInteractive && parsedInteractive.flatSeats.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold uppercase tracking-wider text-sky-300">
              Select Available Seats ({parsedInteractive.flatSeats.length} total):
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Seat e.g. 12A"
                value={seatSearch}
                onChange={(e) => setSeatSearch(e.target.value)}
                className="w-24 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs text-white"
              />
              <select
                value={targetPaxCode}
                onChange={(e) => setTargetPaxCode(e.target.value)}
                className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-xs text-white"
              >
                {availablePaxCodes
                  .filter((c) => !c.startsWith("IN"))
                  .map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
            {filteredSeats.map((s, sIdx) => (
              <button
                key={sIdx}
                type="button"
                onClick={() =>
                  onAddSeat({
                    ondID: s.ondID,
                    segID: s.segID,
                    paxCode: s.paxCode,
                    seatDesignator: s.seatDesignator,
                    charge: s.charge,
                    currency: s.currency,
                    sealed: s.sealed,
                    supplerSpecific: s.supplerSpecific,
                  })
                }
                className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[11px] text-emerald-300 hover:border-emerald-400 hover:bg-emerald-500/20"
              >
                Leg{s.ondID + 1}-S{s.segID + 1} • {s.seatDesignator} ({s.currency}{" "}
                {s.charge})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVE ANCILLARY CART WITH REMOVE CHIPS */}
      {hasCartItems && (
        <div className="space-y-2 border-t border-slate-800 pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-amber-300">
              Selected Ancillaries Cart (Click ✕ to Remove):
            </span>
            <button
              type="button"
              onClick={onBuildValidateAncillary}
              className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-500"
            >
              Step 3: Validate Ancillaries →
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {session.seatCart.map((s, idx) => (
              <span
                key={`seat-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] text-emerald-200"
              >
                Seat {s.seatDesignator} ({s.paxCode}, Leg {s.ondID + 1})
                <button
                  type="button"
                  onClick={() => onRemoveSeat(idx)}
                  className="font-bold text-rose-300 hover:text-white"
                >
                  ✕
                </button>
              </span>
            ))}

            {session.mealCart.map((m, idx) => (
              <span
                key={`meal-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] text-amber-200"
              >
                Meal {m.code} ({m.paxCode}, Leg {m.ondID + 1})
                <button
                  type="button"
                  onClick={() => onRemoveMeal(idx)}
                  className="font-bold text-rose-300 hover:text-white"
                >
                  ✕
                </button>
              </span>
            ))}

            {session.baggageCart.map((b, idx) => (
              <span
                key={`bag-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] text-sky-200"
              >
                Bag {b.code} ({b.paxCode}, Leg {b.ondID + 1})
                <button
                  type="button"
                  onClick={() => onRemoveBaggage(idx)}
                  className="font-bold text-rose-300 hover:text-white"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}