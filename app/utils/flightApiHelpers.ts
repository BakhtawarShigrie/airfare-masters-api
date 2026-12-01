import {
  OndLegInput,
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

export function getNormalizedLegs(form: SearchFormState): OndLegInput[] {
  if (form.tripType === "O") {
    return form.legs.slice(0, 1);
  }
  if (form.tripType === "R") {
    const first = form.legs[0] || {
      originLocation: "ISB",
      destinationLocation: "KHI",
      departureDate: "",
    };
    const second = form.legs[1] || {
      originLocation: first.destinationLocation,
      destinationLocation: first.originLocation,
      departureDate: first.departureDate,
    };
    return [first, second];
  }
  return form.legs;
}

export function buildSearchPayloadJson(
  form: SearchFormState,
  idToken: string,
  agencyCode: string
): string {
  const totalUnits = form.adults + form.childrenCount + form.infants;
  const activeLegs = getNormalizedLegs(form);

  const ondPairs = activeLegs.map((leg) => ({
    departureDate: formatToApiDate(leg.departureDate),
    originLocation: leg.originLocation.trim().toUpperCase(),
    destinationLocation: leg.destinationLocation.trim().toUpperCase(),
  }));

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

function extractSegmentGroupFromOffer(
  offer: ParsedFlightOffer,
  form: SearchFormState,
  selectedBrandIdsByOnd?: Record<number, string>
): Array<Record<string, unknown>> {
  const segmentGroup: Array<Record<string, unknown>> = [];
  const legs = getNormalizedLegs(form);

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

      const chosenBrandId =
        selectedBrandIdsByOnd?.[ondIdx] ||
        (offer.brands?.find((b) => Number(b.ondID) === ondIdx)?.brandId as
          | string
          | undefined);

      const segEntry: Record<string, unknown> = {
        flifo: {
          dateTime: {
            depDate: dt.depDate || "",
            depTime: dt.depTime || "",
            arrDate: dt.arrDate || "",
            arrTime: dt.arrTime || "",
          },
          location: {
            depAirport: loc.depAirport || legs[ondIdx]?.originLocation || "DXB",
            arrAirport: loc.arrAirport || legs[ondIdx]?.destinationLocation || "ISB",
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

      if (chosenBrandId) {
        segEntry.brandId = String(chosenBrandId);
      }

      segmentGroup.push(segEntry);
    });
  });

  return segmentGroup;
}

export function buildGetBrandsPayloadFromOffer(
  offer: ParsedFlightOffer,
  form: SearchFormState
): Record<string, unknown> {
  const legs = getNormalizedLegs(form);
  const firstOrigin = legs[0]?.originLocation.toUpperCase() || "ISB";
  const lastDest =
    legs[legs.length - 1]?.destinationLocation.toUpperCase() || "KHI";

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [offer.supplierCode],
      node: { agencyCode: offer.agencyCode },
      ...(offer.searchKey ? { searchKey: offer.searchKey } : {}),
      content: {
        command: "FlightBrandRQ",
        brandRequest: {
          adt: form.adults,
          chd: form.childrenCount,
          inf: form.infants,
          segmentGroup: extractSegmentGroupFromOffer(offer, form),
          tripType: form.tripType,
          from: firstOrigin,
          to: lastDest,
        },
        supplierSpecific: {
          ...offer.contentSupplierSpecific,
          ...offer.indexSupplierSpecific,
        },
      },
      selectCredential: offer.selectCredential,
    },
  };
}

export function buildValidatePayloadFromOffer(
  offer: ParsedFlightOffer,
  form: SearchFormState,
  selectedBrandIdsByOnd?: Record<number, string>
): Record<string, unknown> {
  const legs = getNormalizedLegs(form);
  const firstOrigin = legs[0]?.originLocation.toUpperCase() || "ISB";
  const lastDest =
    legs[legs.length - 1]?.destinationLocation.toUpperCase() || "KHI";

  const segmentGroup = extractSegmentGroupFromOffer(
    offer,
    form,
    selectedBrandIdsByOnd
  );

  // If embedded brands were selected per OND, build supplierSpecific array per OND
  const baseSuppSpec = {
    ...offer.contentSupplierSpecific,
    ...offer.indexSupplierSpecific,
  };

  let supplierSpecificList: Array<Record<string, unknown>> = [baseSuppSpec];
  let effectiveTotalAmount = offer.totalFare;

  if (offer.brands && offer.brands.length > 0 && selectedBrandIdsByOnd) {
    const selectedBrands = Object.entries(selectedBrandIdsByOnd)
      .map(([ondStr, bId]) =>
        offer.brands?.find(
          (b) => Number(b.ondID) === Number(ondStr) && String(b.brandId) === bId
        )
      )
      .filter((b): b is Record<string, unknown> => Boolean(b));

    if (selectedBrands.length > 0) {
      supplierSpecificList = selectedBrands.map((b) => ({
        ...baseSuppSpec,
        ...(typeof b.supplierSpecific === "object" && b.supplierSpecific !== null
          ? (b.supplierSpecific as Record<string, unknown>)
          : {}),
      }));
      const summed = selectedBrands.reduce(
        (acc, b) => acc + Number(b.total || 0),
        0
      );
      if (summed > 0) effectiveTotalAmount = summed;
    }
  }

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
          from: firstOrigin,
          to: lastDest,
          totalAmount: effectiveTotalAmount,
          ...(offer.dealCode ? { dealCode: offer.dealCode } : {}),
        },
        supplierSpecific: supplierSpecificList,
      },
      selectCredential: offer.selectCredential,
    },
  };
}

export function generateTravelerList(
  adt: number,
  chd: number,
  inf: number,
  includeFullDocs: boolean
): Array<Record<string, unknown>> {
  const list: Array<Record<string, unknown>> = [];

  for (let i = 1; i <= adt; i++) {
    const base: Record<string, unknown> = {
      code: `AD${i}`,
      paxType: "ADT",
      gender: i % 2 === 1 ? "Male" : "Female",
      salutation: i % 2 === 1 ? "Mr" : "Mrs",
      givenName: i === 1 ? "Muhammad" : `Adult${i}`,
      surName: "Khan",
    };
    if (includeFullDocs) {
      base.birthDate = `1${i}-05-1990`;
      base.docType = "1";
      base.documentNumber = `PK100200${i}`;
      base.docIssueCountry = "PK";
      base.expiryDate = "15-05-2031";
      base.nationality = "PK";
      if (i === 1) {
        base.leadPax = true;
        base.contact = {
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
        };
      }
    }
    list.push(base);
  }

  for (let i = 1; i <= chd; i++) {
    const base: Record<string, unknown> = {
      code: `CH${i}`,
      paxType: "CHD",
      gender: i % 2 === 1 ? "Male" : "Female",
      salutation: i % 2 === 1 ? "Mstr" : "Miss",
      givenName: `Child${i}`,
      surName: "Khan",
    };
    if (includeFullDocs) {
      base.birthDate = `1${i}-08-2018`;
      base.docType = "1";
      base.documentNumber = `PK200300${i}`;
      base.docIssueCountry = "PK";
      base.expiryDate = "15-05-2031";
      base.nationality = "PK";
    }
    list.push(base);
  }

  for (let i = 1; i <= inf; i++) {
    const base: Record<string, unknown> = {
      code: `IN${i}`,
      paxType: "INF",
      gender: "Male",
      salutation: "Mstr",
      givenName: `Infant${i}`,
      surName: "Khan",
    };
    if (includeFullDocs) {
      base.birthDate = `1${i}-02-2025`;
      base.docType = "1";
      base.documentNumber = `PK300400${i}`;
      base.docIssueCountry = "PK";
      base.expiryDate = "15-05-2031";
      base.nationality = "PK";
    }
    list.push(base);
  }

  return list;
}