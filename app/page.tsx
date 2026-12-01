"use client";

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import AuthCheckTab from "./components/AuthCheckTab";
import ConsoleHeader from "./components/ConsoleHeader";
import FlightResultsPanel from "./components/FlightResultsPanel";
import FlightSearchForm from "./components/FlightSearchForm";
import RestBookingTab from "./components/RestBookingTab";
import {
  AuthResult,
  ParsedFlightOffer,
  RestResult,
  SearchEngineMode,
  SearchFormState,
  WsHandshakeMode,
  WsMessageItem,
} from "./types/flight-api";
import {
  buildBrowserWsConfig,
  buildSearchPayloadJson,
  buildValidatePayloadFromOffer,
  parseSearchPacket,
} from "./utils/flightApiHelpers";

const DEFAULT_REST_PAYLOAD = JSON.stringify(
  {
    request: {
      service: "FlightRQ",
      supplierCodes: [2],
      node: { agencyCode: "CLI_11300" },
      content: {
        command: "FlightValidateRQ",
        validateFareRequest: {
          target: "Test",
          adt: 1,
          chd: 0,
          inf: 0,
          segmentGroup: [],
          tripType: "O",
          from: "LHE",
          to: "DXB",
          totalAmount: 0,
        },
        supplierSpecific: [{}],
      },
      selectCredential: {
        id: 33,
        officeIdList: [{ id: 24 }],
      },
    },
  },
  null,
  2
);

const SERVER_DEFAULT_DATES = { dep: "", ret: "" };
let cachedClientDefaultDates: { dep: string; ret: string } | null = null;

function getClientDefaultDatesSnapshot() {
  if (!cachedClientDefaultDates) {
    const dep = new Date();
    dep.setUTCDate(dep.getUTCDate() + 15);
    const ret = new Date();
    ret.setUTCDate(ret.getUTCDate() + 22);
    cachedClientDefaultDates = {
      dep: dep.toISOString().split("T")[0],
      ret: ret.toISOString().split("T")[0],
    };
  }
  return cachedClientDefaultDates;
}

function subscribeNoop() {
  return () => {};
}

export default function AirfareApiConsole() {
  const [activeTab, setActiveTab] = useState<"auth" | "websocket" | "rest">("auth");

  const clientDefaultDates = useSyncExternalStore(
    subscribeNoop,
    getClientDefaultDatesSnapshot,
    () => SERVER_DEFAULT_DATES
  );

  // Step 1: Auth States
  const [authLoading, setAuthLoading] = useState(false);
  const [idToken, setIdToken] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [agencyCode, setAgencyCode] = useState("");
  const [authResult, setAuthResult] = useState<AuthResult | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // Step 2: Search Form & WebSocket States
  const [engineMode, setEngineMode] = useState<SearchEngineMode>("server_bridge");
  const [wsUrl, setWsUrl] = useState("wss://pp-api.aiqs.link");
  const [wsHandshakeMode, setWsHandshakeMode] = useState<WsHandshakeMode>("raw");
  const [wsStatus, setWsStatus] = useState<"disconnected" | "connecting" | "connected">(
    "disconnected"
  );
  const [searchForm, setSearchForm] = useState<SearchFormState>({
    searchCommand: "FlightSearchRQ",
    tripType: "O",
    origin: "LHE",
    destination: "DXB",
    departureDate: "",
    returnDate: "",
    adults: 1,
    childrenCount: 0,
    infants: 0,
    cabin: "Y",
    nonStop: false,
    preferredAirline: "",
  });
  const [customPayloadOverride, setCustomPayloadOverride] = useState<string | null>(null);
  const [wsLogs, setWsLogs] = useState<WsMessageItem[]>([]);
  const [flightOffers, setFlightOffers] = useState<ParsedFlightOffer[]>([]);
  const [supplierMeta, setSupplierMeta] = useState("");
  const wsRef = useRef<WebSocket | null>(null);

  // Step 3: REST States
  const [restPath, setRestPath] = useState("/api/air/validate");
  const [restBody, setRestBody] = useState(DEFAULT_REST_PAYLOAD);
  const [restLoading, setRestLoading] = useState(false);
  const [restResult, setRestResult] = useState<RestResult | null>(null);

  const effectiveSearchForm: SearchFormState = useMemo(
    () => ({
      ...searchForm,
      departureDate: searchForm.departureDate || clientDefaultDates.dep,
      returnDate: searchForm.returnDate || clientDefaultDates.ret,
    }),
    [searchForm, clientDefaultDates]
  );

  const generatedWsPayload = useMemo(
    () => buildSearchPayloadJson(effectiveSearchForm, idToken, agencyCode),
    [effectiveSearchForm, idToken, agencyCode]
  );

  const effectiveWsPayload = customPayloadOverride ?? generatedWsPayload;

  useEffect(() => {
    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const updateSearchForm = (patch: Partial<SearchFormState>) => {
    setSearchForm((prev) => ({ ...prev, ...patch }));
    setCustomPayloadOverride(null);
  };

  const appendWsLog = (direction: WsMessageItem["direction"], content: string) => {
    setWsLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString(),
        direction,
        content,
      },
      ...prev,
    ]);
  };

  const handleTestAuth = async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth", { method: "POST" });
      const data = (await res.json()) as AuthResult;
      setAuthResult(data);
      if (data.idToken) setIdToken(data.idToken);
      if (data.accessToken) setAccessToken(data.accessToken);
      if (data.agencyCode) setAgencyCode(data.agencyCode);
    } catch (err) {
      setAuthResult({
        ok: false,
        status: 500,
        durationMs: 0,
        idToken: "",
        accessToken: "",
        error: err instanceof Error ? err.message : "Failed to reach /api/auth",
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCopyToken = async () => {
    if (!idToken) return;
    await navigator.clipboard.writeText(idToken);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const handleServerBridgeSearch = async () => {
    let parsedPayload: Record<string, unknown>;
    try {
      parsedPayload = JSON.parse(effectiveWsPayload) as Record<string, unknown>;
    } catch {
      appendWsLog("error", "Search JSON Payload mein syntax error hai.");
      return;
    }

    setFlightOffers([]);
    setSupplierMeta("Server Bridge connecting to AIQS WebSocket...");
    setWsStatus("connecting");

    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wsUrl,
          idToken,
          payload: parsedPayload,
        }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        strategyUsed?: string;
        logs?: Array<{
          timestamp: string;
          direction: WsMessageItem["direction"];
          content: string;
        }>;
        packets?: Array<Record<string, unknown>>;
        error?: string;
      };

      if (Array.isArray(data.logs)) {
        const formattedLogs: WsMessageItem[] = data.logs
          .slice()
          .reverse()
          .map((item, idx) => ({
            id: `${Date.now()}-${idx}`,
            timestamp: item.timestamp,
            direction: item.direction,
            content: item.content,
          }));
        setWsLogs((prev) => [...formattedLogs, ...prev]);
      }

      if (data.ok && Array.isArray(data.packets) && data.packets.length > 0) {
        setWsStatus("connected");
        const collectedOffers: ParsedFlightOffer[] = [];
        let latestMeta = "";
        for (const pkt of data.packets) {
          const { metaText, offers } = parseSearchPacket(pkt, agencyCode);
          if (metaText) latestMeta = metaText;
          if (offers.length > 0) collectedOffers.push(...offers);
        }
        setFlightOffers(collectedOffers);
        setSupplierMeta(
          latestMeta ||
            `Connected via ${data.strategyUsed || "Server"} (${collectedOffers.length} offers)`
        );
      } else {
        setWsStatus("disconnected");
        setSupplierMeta(
          data.error || "Connection rejected — inspect 'Raw WS Logs' tab on right"
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Server bridge request failed";
      appendWsLog("error", msg);
      setSupplierMeta(msg);
      setWsStatus("disconnected");
    }
  };

  const handleBrowserDirectSearch = () => {
    if (wsRef.current) wsRef.current.close();

    const { url, protocols } = buildBrowserWsConfig(wsUrl, wsHandshakeMode, idToken);

    setFlightOffers([]);
    setSupplierMeta("Connecting from browser...");
    setWsStatus("connecting");
    appendWsLog("system", `Browser connecting to ${url}...`);

    try {
      const socket = protocols ? new WebSocket(url, protocols) : new WebSocket(url);
      wsRef.current = socket;

      socket.onopen = () => {
        setWsStatus("connected");
        setSupplierMeta("Searching suppliers...");
        appendWsLog("system", "WebSocket Connected. Sending FlightSearchRQ...");
        socket.send(effectiveWsPayload);
        appendWsLog("sent", effectiveWsPayload);
      };

      socket.onmessage = (event) => {
        const rawStr = String(event.data);
        try {
          const parsed = JSON.parse(rawStr) as Record<string, unknown>;
          appendWsLog("received", JSON.stringify(parsed, null, 2));

          const { metaText, offers } = parseSearchPacket(parsed, agencyCode);
          if (metaText) setSupplierMeta(metaText);
          if (offers.length > 0) setFlightOffers((prev) => [...prev, ...offers]);
        } catch {
          appendWsLog("received", rawStr);
        }
      };

      socket.onerror = () => {
        setSupplierMeta("Browser WS Failed — Switch to 'Server Bridge (Auto)'");
        appendWsLog(
          "error",
          `Browser WebSocket failed for ${url}. Use 'Server Bridge (Auto)' mode so Authorization header can be sent.`
        );
      };

      socket.onclose = (event) => {
        setWsStatus("disconnected");
        appendWsLog(
          "system",
          `WebSocket Closed (Code: ${event.code}${event.reason ? `, Reason: ${event.reason}` : ""})`
        );
      };
    } catch (err) {
      setWsStatus("disconnected");
      appendWsLog(
        "error",
        err instanceof Error ? err.message : "Failed to open WebSocket"
      );
    }
  };

  const handleWsSearch = () => {
    if (!idToken.trim()) {
      appendWsLog(
        "error",
        "Pehle Step 1 mein 'Generate IdToken' click karein taake IdToken mil jaye."
      );
      return;
    }

    if (engineMode === "server_bridge") {
      void handleServerBridgeSearch();
    } else {
      handleBrowserDirectSearch();
    }
  };

  const handleWsDisconnect = () => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setWsStatus("disconnected");
  };

  const handlePrepareValidate = (offer: ParsedFlightOffer) => {
    const validatePayload = buildValidatePayloadFromOffer(offer, effectiveSearchForm);
    setRestPath("/api/air/validate");
    setRestBody(JSON.stringify(validatePayload, null, 2));
    setRestResult(null);
    setActiveTab("rest");
  };

  const handleTestRest = async () => {
    setRestLoading(true);
    setRestResult(null);

    let parsedPayload: unknown = undefined;
    if (restBody.trim()) {
      try {
        parsedPayload = JSON.parse(restBody);
      } catch {
        setRestResult({
          ok: false,
          status: 400,
          durationMs: 0,
          error: "Request Body JSON mein syntax error hai.",
        });
        setRestLoading(false);
        return;
      }
    }

    try {
      const res = await fetch("/api/rest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: restPath,
          method: "POST",
          token: idToken,
          payload: parsedPayload,
        }),
      });
      const data = (await res.json()) as RestResult;
      setRestResult(data);
    } catch (err) {
      setRestResult({
        ok: false,
        status: 500,
        durationMs: 0,
        error: err instanceof Error ? err.message : "REST call failed",
      });
    } finally {
      setRestLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <ConsoleHeader
        agencyCode={agencyCode}
        idToken={idToken}
        onIdTokenChange={setIdToken}
        wsStatus={wsStatus}
        authLoading={authLoading}
        onGenerateToken={handleTestAuth}
        copiedToken={copiedToken}
        onCopyToken={handleCopyToken}
      />

      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab("auth")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "auth"
                ? "bg-sky-600 text-white"
                : "bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            }`}
          >
            Step 1: Auth Check (Cognito)
          </button>
          <button
            onClick={() => setActiveTab("websocket")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "websocket"
                ? "bg-sky-600 text-white"
                : "bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            }`}
          >
            Step 2: Live Flight Search ({flightOffers.length})
          </button>
          <button
            onClick={() => setActiveTab("rest")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "rest"
                ? "bg-sky-600 text-white"
                : "bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            }`}
          >
            Step 3: Validate Fare &amp; Booking (REST)
          </button>
        </div>

        {activeTab === "auth" && (
          <AuthCheckTab
            authLoading={authLoading}
            accessToken={accessToken}
            authResult={authResult}
            onRunAuth={handleTestAuth}
          />
        )}

        {activeTab === "websocket" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <FlightSearchForm
              form={effectiveSearchForm}
              onUpdateForm={updateSearchForm}
              engineMode={engineMode}
              onEngineModeChange={setEngineMode}
              wsUrl={wsUrl}
              onWsUrlChange={setWsUrl}
              wsHandshakeMode={wsHandshakeMode}
              onWsHandshakeModeChange={setWsHandshakeMode}
              wsStatus={wsStatus}
              effectivePayload={effectiveWsPayload}
              isPayloadOverridden={customPayloadOverride !== null}
              onPayloadOverride={setCustomPayloadOverride}
              onSearch={handleWsSearch}
              onDisconnect={handleWsDisconnect}
            />
            <FlightResultsPanel
              flightOffers={flightOffers}
              supplierMeta={supplierMeta}
              wsLogs={wsLogs}
              onClearLogs={() => setWsLogs([])}
              onSelectOfferForValidate={handlePrepareValidate}
            />
          </div>
        )}

        {activeTab === "rest" && (
          <RestBookingTab
            restPath={restPath}
            onRestPathChange={setRestPath}
            restBody={restBody}
            onRestBodyChange={setRestBody}
            restLoading={restLoading}
            restResult={restResult}
            onSendRest={handleTestRest}
          />
        )}
      </main>
    </div>
  );
}