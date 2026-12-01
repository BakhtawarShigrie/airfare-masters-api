export interface AuthResult {
  ok: boolean;
  status: number;
  durationMs: number;
  endpoint?: string;
  idToken: string;
  accessToken: string;
  expiresIn?: number;
  agencyCode?: string;
  email?: string;
  data?: Record<string, unknown>;
  error?: string;
}

export interface WsMessageItem {
  id: string;
  timestamp: string;
  direction: "sent" | "received" | "system" | "error";
  content: string;
}

export type SearchEngineMode = "server_bridge" | "browser_direct";

export type WsHandshakeMode =
  | "raw"
  | "subprotocol_bearer"
  | "path_message"
  | "query_token";

export interface OndLegInput {
  originLocation: string;
  destinationLocation: string;
  departureDate: string; // YYYY-MM-DD in UI, converted to DD-MM-YYYY for API
}

export interface SearchFormState {
  searchCommand: "FlightSearchRQ" | "CalendarSearchRQ";
  tripType: "O" | "R" | "M";
  legs: OndLegInput[];
  adults: number;
  childrenCount: number;
  infants: number;
  cabin: "Y" | "W" | "M" | "C" | "F";
  nonStop: boolean;
  preferredAirline: string;
}

export interface ParsedFlightOffer {
  id: string;
  supplierCode: number;
  agencyCode: string;
  searchKey: string;
  selectCredential: Record<string, unknown>;
  contentSupplierSpecific: Record<string, unknown>;
  indexSupplierSpecific: Record<string, unknown>;
  issuingAirline: string;
  totalFare: number;
  baseFare: string;
  tax: string;
  currency: string;
  refundable: boolean;
  instantTicketing: boolean;
  bookOnHold: boolean;
  brandedFareSupported: boolean;
  brandedFareSeparate: boolean;
  dealCode?: unknown[];
  brands?: Array<Record<string, unknown>>;
  ondPairs: Array<Record<string, unknown>>;
  rawFlightIndex: Record<string, unknown>;
}

export interface RestResult {
  ok: boolean;
  status: number;
  durationMs: number;
  targetUrl?: string;
  data?: unknown;
  error?: string;
}

export interface CertificationLogEntry {
  id: string;
  testLabel: string;
  stepName: string;
  channel: "WEBSOCKET" | "REST";
  endpoint: string;
  timestamp: string;
  status: number | string;
  request: unknown;
  response: unknown;
}