import {
  ParsedFlightOffer,
  SearchFormState,
  WsHandshakeMode,
} from "../types/flight-api";

export function formatToApiDate(isoDate: string): string {
  if (!isoDate || !isoDate.includes("-")) return isoDate;
  const [yyyy, mm, dd] = isoDate.split("-");
  return `${dd}-${mm}-${yyyy}`;
}

export function formatHHMM(hhmm?: string): string {
  if (!hhmm || hhmm.length < 4) return hhmm || "--:--";
  return `${hhmm.slice(0, 2)}:${hhmm.slice(2, 4)}`;
}

export function buildBrowserWsConfig(
  baseUrl: string,
  mode: WsHandshakeMode,
  idToken: string
): { url: string; protocols?: string[] } {
  const cleanBase = baseUrl.trim().replace(/\/$/, "");
  const cleanToken = idToken.trim();

  switch (mode) {
    case "subprotocol_bearer":
      return {
        url: cleanBase,
        protocols: cleanToken ? ["Bearer", cleanToken] : undefined,
      };
    case "path_message":
      return { url: `${cleanBase}/message` };
    case "query_token":
      return {
        url: cleanToken
          ? `${cleanBase}?token=${encodeURIComponent(cleanToken)}`
          : cleanBase,
      };
    case "raw":
    default:
      return { url: cleanBase };
  }
}

export function buildSearchPayloadJson(
  form: SearchFormState,
  idToken: string,
  agencyCode: string
): string {
  const totalUnits = form.adults + form.childrenCount + form.infants;
  const ondPairs =
    form.tripType === "R" && form.returnDate
      ? [
          {
            departureDate: formatToApiDate(form.departureDate),
            originLocation: form.origin.trim().toUpperCase(),
            destinationLocation: form.destination.trim().toUpperCase(),
          },
          {
            departureDate: formatToApiDate(form.returnDate),
            originLocation: form.destination.trim().toUpperCase(),
            destinationLocation: form.origin.trim().toUpperCase(),
          },
        ]
      : [
          {
            departureDate: formatToApiDate(form.departureDate),
            originLocation: form.origin.trim().toUpperCase(),
            destinationLocation: form.destination.trim().toUpperCase(),
          },
        ];

  const airlines = form.preferredAirline
    .split(",")
    .map((a) => a.trim().toUpperCase())
    .filter(Boolean);

  const payload = {
    request: {
      service: "FlightRQ",
      token: idToken || "{{IdToken}}",
      node: {
        currency: "PKR",
        agencyCode: agencyCode || "CLI_11300",
      },
      content: {
        command: form.searchCommand,
        criteria: {
          criteriaType: "Air",
          commonRequestSearch: {
            numberOfUnits: totalUnits,
            typeOfUnit: "PX",
            resultsCount: "50",
          },
          ondPairs,
          preferredAirline: airlines,
          nonStop: form.nonStop,
          cabin: form.cabin,
          maxStopQuantity: form.nonStop ? "Direct" : "All",
          tripType: form.tripType,
          target: "Test",
          paxQuantity: {
            adt: form.adults,
            chd: form.childrenCount,
            inf: form.infants,
          },
        },
      },
    },
  };

  return JSON.stringify(payload, null, 2);
}

export function parseSearchPacket(
  rawJson: Record<string, unknown>,
  fallbackAgencyCode: string
): { metaText?: string; offers: ParsedFlightOffer[] } {
  let metaText: string | undefined;

  const reqDetails = rawJson.requestDetails as Record<string, unknown> | undefined;
  if (reqDetails?.count) {
    metaText = `Suppliers triggered: ${String(reqDetails.count)}`;
  }

  const responseObj = rawJson.response as Record<string, unknown> | undefined;
  if (!responseObj) return { metaText, offers: [] };

  const content = (responseObj.content as Record<string, unknown>) || {};
  const searchResponse = (content.searchResponse as Record<string, unknown>) || {};
  const flightIndex = Array.isArray(searchResponse.flightIndex)
    ? (searchResponse.flightIndex as Array<Record<string, unknown>>)
    : [];

  const totalPages = String(content.totalPages || "1");
  const currentPage = String(content.currentPage || "1");
  const supplierCode = Number(responseObj.supplierCode || 0);

  metaText = `Supplier #${supplierCode} • Page ${currentPage}/${totalPages} • ${flightIndex.length} offers`;

  if (flightIndex.length === 0) return { metaText, offers: [] };

  const nodeObj = (responseObj.node as Record<string, unknown>) || {};
  const selectCred = (responseObj.selectCredential as Record<string, unknown>) || {};
  const searchKey = String(responseObj.searchKey || "");
  const contentSuppSpec = (content.supplierSpecific as Record<string, unknown>) || {};

  const offers: ParsedFlightOffer[] = flightIndex.map((item, idx) => {
    const fare = (item.fare as Record<string, unknown>) || {};
    const ondPairs = Array.isArray(item.ondPairs)
      ? (item.ondPairs as Array<Record<string, unknown>>)
      : [];
    const firstOnd = (ondPairs[0]?.ond as Record<string, unknown>) || {};
    const firstDetails = Array.isArray(ondPairs[0]?.flightDetails)
      ? (ondPairs[0].flightDetails as Array<Record<string, unknown>>)
      : [];
    const firstSegInfo =
      (firstDetails[0]?.flifo as Record<string, unknown>) ||
      (firstDetails[0]?.fInfo as Record<string, unknown>) ||
      {};
    const firstComp = (firstSegInfo.companyId as Record<string, unknown>) || {};

    const resolvedAirline = String(
      firstOnd.issuingAirline || firstComp.mktgAirline || "AIR"
    );

    return {
      id: `${supplierCode}-${currentPage}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      supplierCode,
      agencyCode: String(nodeObj.agencyCode || fallbackAgencyCode || "CLI_11300"),
      searchKey,
      selectCredential: selectCred,
      contentSupplierSpecific: contentSuppSpec,
      indexSupplierSpecific: (item.supplierSpecific as Record<string, unknown>) || {},
      issuingAirline: resolvedAirline,
      totalFare: Number(fare.total || 0),
      baseFare: String(fare.baseFare || "0"),
      tax: String(fare.tax || "0"),
      currency: String(fare.currency || nodeObj.currency || "PKR"),
      refundable: Boolean(item.refundable),
      instantTicketing: Boolean(item.instantTicketing),
      bookOnHold: Boolean(item.bookOnHold),
      brandedFareSupported: Boolean(item.brandedFareSupported),
      brandedFareSeparate: Boolean(item.brandedFareSeparate),
      dealCode: Array.isArray(item.dealCode) ? item.dealCode : undefined,
      brands: Array.isArray(item.brands)
        ? (item.brands as Array<Record<string, unknown>>)
        : undefined,
      ondPairs,
      rawFlightIndex: item,
    };
  });

  return { metaText, offers };
}

export function buildValidatePayloadFromOffer(
  offer: ParsedFlightOffer,
  form: SearchFormState
): Record<string, unknown> {
  const segmentGroup: Array<Record<string, unknown>> = [];

  offer.ondPairs.forEach((pair, ondIdx) => {
    const details = Array.isArray(pair.flightDetails)
      ? (pair.flightDetails as Array<Record<string, unknown>>)
      : [];

    details.forEach((seg, segIdx) => {
      const info =
        (seg.flifo as Record<string, unknown>) ||
        (seg.fInfo as Record<string, unknown>) ||
        {};
      const dt = (info.dateTime as Record<string, unknown>) || {};
      const loc = (info.location as Record<string, unknown>) || {};
      const comp = (info.companyId as Record<string, unknown>) || {};
      const matchingBrand = offer.brands?.find((b) => Number(b.ondID) === ondIdx);

      const segEntry: Record<string, unknown> = {
        flifo: {
          dateTime: {
            depDate: dt.depDate || "",
            depTime: dt.depTime || "",
            arrDate: dt.arrDate || "",
            arrTime: dt.arrTime || "",
          },
          location: {
            depAirport: loc.depAirport || form.origin,
            arrAirport: loc.arrAirport || form.destination,
          },
          mktgAirline: comp.mktgAirline || offer.issuingAirline,
          operAirline: comp.operAirline || offer.issuingAirline,
          issuingAirline: offer.issuingAirline,
          flightNo: String(info.flightNo || ""),
          rbd: String(info.rbd || "Y"),
          flightTypeDetails: {
            ondID: ondIdx,
            segID: segIdx,
          },
        },
      };

      if (matchingBrand?.brandId) {
        segEntry.brandId = String(matchingBrand.brandId);
      }

      segmentGroup.push(segEntry);
    });
  });

  const mergedSupplierSpecific = {
    ...offer.contentSupplierSpecific,
    ...offer.indexSupplierSpecific,
  };

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode],
      node: {
        agencyCode: offer.agencyCode,
      },
      ...(offer.searchKey ? { searchKey: offer.searchKey } : {}),
      content: {
        command: "FlightValidateRQ",
        validateFareRequest: {
          target: "Test",
          adt: form.adults,
          chd: form.childrenCount,
          inf: form.infants,
          segmentGroup,
          tripType: form.tripType,
          from: form.origin.toUpperCase(),
          to: form.destination.toUpperCase(),
          totalAmount: offer.totalFare,
          ...(offer.dealCode ? { dealCode: offer.dealCode } : {}),
        },
        supplierSpecific: [mergedSupplierSpecific],
      },
      selectCredential: offer.selectCredential,
    },
  };
}