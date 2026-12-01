import { generateTravelerList } from "./flightApiHelpers";

export interface SelectedBrandItem {
  ondID: number;
  brandId: string;
  brandName: string;
  total: number;
  currency: string;
  supplierSpecific: Record<string, unknown>;
}

export interface SelectedBaggageItem {
  ondID: number;
  segID: number;
  paxCode: string;
  code: string;
  description: string;
  charge: number;
  currency: string;
  value: number;
  unit: string;
  sealed: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface SelectedMealItem {
  ondID: number;
  segID: number;
  paxCode: string;
  code: string;
  name: string;
  description: string;
  charge: number;
  currency: string;
  sealed: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface SelectedSeatItem {
  ondID: number;
  segID: number;
  paxCode: string;
  seatDesignator: string;
  charge: string;
  currency: string;
  sealed: string;
  supplerSpecific?: Record<string, unknown>;
}

export interface EditablePassenger {
  code: string;
  paxType: "ADT" | "CHD" | "INF";
  salutation: string;
  givenName: string;
  surName: string;
  gender: "Male" | "Female";
  birthDate: string; // DD-MM-YYYY
  documentNumber: string;
  docIssueCountry: string;
  expiryDate: string; // DD-MM-YYYY
  nationality: string;
  email: string;
  phone: string;
}

export interface BookingSessionState {
  supplierCode: number;
  node: Record<string, unknown>;
  selectCredential: Record<string, unknown>;
  searchKey: string;
  tripType: string;
  adt: number;
  chd: number;
  inf: number;
  segmentGroup: Array<Record<string, unknown>>;
  supplierSpecific: Record<string, unknown>;
  selectedBrands: Record<number, SelectedBrandItem>;
  sealedToken: string;
  fare: Record<string, unknown>;
  dealCode?: unknown[];
  instantTicketing: boolean;
  baggageCart: SelectedBaggageItem[];
  mealCart: SelectedMealItem[];
  seatCart: SelectedSeatItem[];
  bookingRefId: string;
  pnr: string;
  eTicketNumbers: string[];
}

export function asRecord(val: unknown): Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : {};
}

export function asArray(val: unknown): Array<Record<string, unknown>> {
  return Array.isArray(val) ? (val as Array<Record<string, unknown>>) : [];
}

export function buildDefaultEditablePassengers(
  adt: number,
  chd: number,
  inf: number
): EditablePassenger[] {
  const list: EditablePassenger[] = [];

  for (let i = 1; i <= Math.max(1, adt); i++) {
    list.push({
      code: `AD${i}`,
      paxType: "ADT",
      salutation: i % 2 === 1 ? "Mr" : "Mrs",
      givenName: i === 1 ? "Muhammad" : `Ayesha`,
      surName: "Khan",
      gender: i % 2 === 1 ? "Male" : "Female",
      birthDate: `1${i}-05-1990`,
      documentNumber: `PK100200${i}`,
      docIssueCountry: "PK",
      expiryDate: "15-05-2031",
      nationality: "PK",
      email: "info@flywonder.pk",
      phone: "3001234567",
    });
  }

  for (let i = 1; i <= chd; i++) {
    list.push({
      code: `CH${i}`,
      paxType: "CHD",
      salutation: i % 2 === 1 ? "Mstr" : "Miss",
      givenName: i === 1 ? "Zain" : `Sara`,
      surName: "Khan",
      gender: i % 2 === 1 ? "Male" : "Female",
      birthDate: `1${i}-08-2018`,
      documentNumber: `PK200300${i}`,
      docIssueCountry: "PK",
      expiryDate: "15-05-2031",
      nationality: "PK",
      email: "info@flywonder.pk",
      phone: "3001234567",
    });
  }

  for (let i = 1; i <= inf; i++) {
    list.push({
      code: `IN${i}`,
      paxType: "INF",
      salutation: "Mstr",
      givenName: `Ayan`,
      surName: "Khan",
      gender: "Male",
      birthDate: `1${i}-02-2025`,
      documentNumber: `PK300400${i}`,
      docIssueCountry: "PK",
      expiryDate: "15-05-2031",
      nationality: "PK",
      email: "info@flywonder.pk",
      phone: "3001234567",
    });
  }

  return list;
}

export function createEmptyBookingSession(): BookingSessionState {
  return {
    supplierCode: 2,
    node: { agencyCode: "CLI_11300" },
    selectCredential: { id: 33, officeIdList: [{ id: 24 }] },
    searchKey: "",
    tripType: "O",
    adt: 1,
    chd: 0,
    inf: 0,
    segmentGroup: [],
    supplierSpecific: {},
    selectedBrands: {},
    sealedToken: "",
    fare: {},
    instantTicketing: false,
    baggageCart: [],
    mealCart: [],
    seatCart: [],
    bookingRefId: "",
    pnr: "",
    eTicketNumbers: [],
  };
}

export function extractSessionUpdateFromRest(
  prev: BookingSessionState,
  requestPayload: unknown,
  responseData: unknown
): BookingSessionState {
  const next: BookingSessionState = { ...prev };

  const reqRoot = asRecord(asRecord(requestPayload).request);
  if (Array.isArray(reqRoot.supplierCodes) && reqRoot.supplierCodes[0]) {
    next.supplierCode = Number(reqRoot.supplierCodes[0]);
  }
  if (Object.keys(asRecord(reqRoot.node)).length > 0) {
    next.node = asRecord(reqRoot.node);
  }
  if (Object.keys(asRecord(reqRoot.selectCredential)).length > 0) {
    next.selectCredential = asRecord(reqRoot.selectCredential);
  }
  if (reqRoot.searchKey) {
    next.searchKey = String(reqRoot.searchKey);
  }

  const reqContent = asRecord(reqRoot.content);
  const valReq = asRecord(reqContent.validateFareRequest);
  const brandReq = asRecord(reqContent.brandRequest);
  const activeReqBlock =
    Object.keys(valReq).length > 0
      ? valReq
      : Object.keys(brandReq).length > 0
      ? brandReq
      : null;

  if (activeReqBlock) {
    if (activeReqBlock.adt !== undefined) next.adt = Number(activeReqBlock.adt);
    if (activeReqBlock.chd !== undefined) next.chd = Number(activeReqBlock.chd);
    if (activeReqBlock.inf !== undefined) next.inf = Number(activeReqBlock.inf);
    if (activeReqBlock.tripType) next.tripType = String(activeReqBlock.tripType);
    if (Array.isArray(activeReqBlock.segmentGroup)) {
      next.segmentGroup = asArray(activeReqBlock.segmentGroup);
    }
  }

  const root = asRecord(responseData);
  const resp = asRecord(root.response);
  if (Object.keys(resp).length === 0) return next;

  if (resp.supplierCode !== undefined) next.supplierCode = Number(resp.supplierCode);
  if (Object.keys(asRecord(resp.node)).length > 0) next.node = asRecord(resp.node);
  if (Object.keys(asRecord(resp.selectCredential)).length > 0) {
    next.selectCredential = asRecord(resp.selectCredential);
  }
  if (resp.searchKey) next.searchKey = String(resp.searchKey);

  const content = asRecord(resp.content);
  const command = String(content.command || "");

  if (Object.keys(asRecord(content.supplierSpecific)).length > 0) {
    next.supplierSpecific = asRecord(content.supplierSpecific);
  }

  const validateRS = asRecord(content.validateFareResponse);
  const validateAncRS = asRecord(content.validateAncillaryFareResponse);
  const activeValRS =
    Object.keys(validateAncRS).length > 0
      ? validateAncRS
      : Object.keys(validateRS).length > 0
      ? validateRS
      : null;

  if (activeValRS) {
    if (typeof activeValRS.sealed === "string" && activeValRS.sealed) {
      next.sealedToken = activeValRS.sealed;
    }
    if (Object.keys(asRecord(activeValRS.fare)).length > 0) {
      next.fare = asRecord(activeValRS.fare);
    }
    if (Array.isArray(activeValRS.dealCode)) {
      next.dealCode = activeValRS.dealCode;
    }
    if (activeValRS.instantTicketing !== undefined) {
      next.instantTicketing = Boolean(activeValRS.instantTicketing);
    }
    const pax = asRecord(activeValRS.paxQuantity);
    if (pax.adt !== undefined) next.adt = Number(pax.adt);
    if (pax.chd !== undefined) next.chd = Number(pax.chd);
    if (pax.inf !== undefined) next.inf = Number(pax.inf);
    if (activeValRS.tripType) next.tripType = String(activeValRS.tripType);

    const respSegs = asArray(activeValRS.segmentGroup);
    if (respSegs.length > 0) {
      next.segmentGroup = respSegs.map((sg, idx) => {
        const segInfo = asRecord(sg.segInfo);
        const flifo = asRecord(segInfo.flifo);
        const dt = asRecord(segInfo.dateTime);
        const ondId = Number(sg.ondID ?? idx);
        const chosenBrand = next.selectedBrands[ondId];

        return {
          ...(chosenBrand ? { brandId: chosenBrand.brandId } : {}),
          fareBasis: String(sg.fareBasis || ""),
          duration: String(flifo.duration || "0200"),
          stops: Number(sg.stops || 0),
          flifo: {
            dateTime: {
              depDate: String(dt.depDate || ""),
              depTime: String(dt.depTime || ""),
              arrDate: String(dt.arrDate || ""),
              arrTime: String(dt.arrTime || ""),
            },
            location: {
              depAirport: String(flifo.depAirport || sg.originCity || ""),
              arrAirport: String(flifo.arrAirport || sg.destinationCity || ""),
            },
            mktgAirline: String(flifo.mktgAirline || ""),
            operAirline: String(flifo.operAirline || ""),
            issuingAirline: String(flifo.issuingAirline || ""),
            flightNo: String(flifo.flightNo || ""),
            rbd: String(flifo.rbd || "Y"),
            cabin: String(flifo.cabin || "Y"),
            flightTypeDetails: {
              ondID: ondId,
              segID: Number(segInfo.segID ?? 0),
            },
          },
        };
      });
    }
  }

  const repriceRS = asRecord(content.repriceFlightValidateResponse);
  if (Object.keys(repriceRS).length > 0 && typeof repriceRS.sealed === "string") {
    next.sealedToken = repriceRS.sealed;
  }

  const bookRS = asRecord(content.bookFlightRS);
  const bookResult = asRecord(content.bookFlightResult);
  if (bookRS.bookingRefId || bookResult.bookingRefId) {
    next.bookingRefId = String(bookRS.bookingRefId || bookResult.bookingRefId);
  }
  if (bookRS.pnr || bookResult.pnr) {
    next.pnr = String(bookRS.pnr || bookResult.pnr);
  }

  const tripRS = asRecord(content.tripDetailRS);
  const tripUi = asRecord(asRecord(tripRS.tripDetailsUiData).response);
  const issueRS = asRecord(content.issueTicketRS);

  if (tripRS.bookingRefId || issueRS.bookingRefId) {
    next.bookingRefId = String(tripRS.bookingRefId || issueRS.bookingRefId);
  }
  if (tripRS.pnr || tripUi.pnr || issueRS.pnr) {
    next.pnr = String(tripRS.pnr || tripUi.pnr || issueRS.pnr);
  }

  const travelers =
    asArray(issueRS.travelerInfo).length > 0
      ? asArray(issueRS.travelerInfo)
      : asArray(tripUi.travelerInfo);
  if (travelers.length > 0) {
    const tickets: string[] = [];
    travelers.forEach((t) => {
      asArray(t.eTickets).forEach((et) => {
        if (et.eTicketNumber) tickets.push(String(et.eTicketNumber));
      });
    });
    if (tickets.length > 0) next.eTicketNumbers = tickets;
  }

  if (command === "FlightRetrieveBookingRS" && asArray(tripUi.ondPairs).length > 0) {
    const builtSegs: Array<Record<string, unknown>> = [];
    asArray(tripUi.ondPairs).forEach((pair, ondIdx) => {
      asArray(pair.segments).forEach((seg, segIdx) => {
        builtSegs.push({
          flifo: {
            dateTime: {
              depDate: seg.depDate || "",
              depTime: seg.depTime || "",
              arrDate: seg.arrDate || "",
              arrTime: seg.arrTime || "",
            },
            location: {
              depAirport: seg.depAirport || "",
              arrAirport: seg.arrAirport || "",
            },
            mktgAirline: seg.mktgAirline || "",
            operAirline: seg.operAirline || "",
            issuingAirline: seg.issuingAirline || "",
            flightNo: String(seg.flightNo || ""),
            rbd: String(seg.rbd || "Y"),
            cabin: String(seg.cabin || "Y"),
            flightTypeDetails: { ondID: ondIdx, segID: segIdx },
          },
        });
      });
    });
    if (builtSegs.length > 0) next.segmentGroup = builtSegs;
  }

  return next;
}

export function buildValidateWithSelectedBrands(
  session: BookingSessionState
): Record<string, unknown> {
  const brandList = Object.values(session.selectedBrands).sort(
    (a, b) => a.ondID - b.ondID
  );

  const updatedSegments = session.segmentGroup.map((seg, idx) => {
    const flifo = asRecord(seg.flifo);
    const ftd = asRecord(flifo.flightTypeDetails);
    const ondId = Number(ftd.ondID ?? idx);
    const chosen = session.selectedBrands[ondId];
    return {
      ...seg,
      ...(chosen ? { brandId: chosen.brandId } : {}),
    };
  });

  const supplierSpecificArray =
    brandList.length > 0
      ? brandList.map((b) => ({
          ...session.supplierSpecific,
          ...b.supplierSpecific,
        }))
      : [session.supplierSpecific];

  const firstSeg = asRecord(updatedSegments[0]?.flifo);
  const lastSeg = asRecord(updatedSegments[updatedSegments.length - 1]?.flifo);
  const fromAirport = String(asRecord(firstSeg.location).depAirport || "ISB");
  const toAirport = String(asRecord(lastSeg.location).arrAirport || "KHI");

  const summedTotal =
    brandList.reduce((acc, b) => acc + Number(b.total || 0), 0) ||
    Number(session.fare.total || 0);

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [session.supplierCode],
      node: session.node,
      ...(session.searchKey ? { searchKey: session.searchKey } : {}),
      content: {
        command: "FlightValidateRQ",
        validateFareRequest: {
          target: "Test",
          adt: session.adt,
          chd: session.chd,
          inf: session.inf,
          segmentGroup: updatedSegments,
          tripType: session.tripType,
          from: fromAirport,
          to: toAirport,
          totalAmount: summedTotal,
          ...(session.dealCode ? { dealCode: session.dealCode } : {}),
        },
        supplierSpecific: supplierSpecificArray,
      },
      selectCredential: session.selectCredential,
    },
  };
}

export function buildAncillaryFetchPayload(
  session: BookingSessionState,
  command: "FlightBaggageAncillaryRQ" | "FlightMealAncillaryRQ" | "FlightSeatAncillaryRQ",
  reqKey: "flightBaggageRequest" | "flightMealRequest" | "flightSeatRequest",
  customPassengers?: EditablePassenger[]
): Record<string, unknown> {
  const segsWithBrands = session.segmentGroup.map((seg, idx) => {
    const flifo = asRecord(seg.flifo);
    const ftd = asRecord(flifo.flightTypeDetails);
    const ondId = Number(ftd.ondID ?? idx);
    const chosen = session.selectedBrands[ondId];
    return {
      flifo,
      ...(chosen
        ? { brandId: chosen.brandId }
        : seg.brandId
        ? { brandId: seg.brandId }
        : {}),
    };
  });

  const travelerInfo =
    customPassengers && customPassengers.length > 0
      ? customPassengers.map((p) => ({
          code: p.code,
          paxType: p.paxType,
          gender: p.gender,
          salutation: p.salutation,
          givenName: p.givenName,
          surName: p.surName,
        }))
      : generateTravelerList(session.adt, session.chd, session.inf, false);

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [session.supplierCode],
      node: session.node,
      ...(session.searchKey ? { searchKey: session.searchKey } : {}),
      content: {
        command,
        [reqKey]: {
          adt: session.adt,
          chd: session.chd,
          inf: session.inf,
          travelerInfo,
          segmentGroup: segsWithBrands,
        },
        supplierSpecific: session.supplierSpecific,
      },
      selectCredential: session.selectCredential,
    },
  };
}

export function buildValidateAncillaryFromCart(
  session: BookingSessionState,
  customPassengers?: EditablePassenger[]
): Record<string, unknown> {
  const cleanSegments = session.segmentGroup.map((seg, idx) => {
    const flifo = asRecord(seg.flifo);
    const ftd = asRecord(flifo.flightTypeDetails);
    const ondId = Number(ftd.ondID ?? idx);
    const chosen = session.selectedBrands[ondId];
    return {
      flifo,
      ...(chosen
        ? { brandId: chosen.brandId }
        : seg.brandId
        ? { brandId: seg.brandId }
        : {}),
    };
  });

  const bagGroupsMap = new Map<
    string,
    { ondID: number; segID: number; byPax: Map<string, SelectedBaggageItem[]> }
  >();
  session.baggageCart.forEach((b) => {
    const key = `${b.ondID}-${b.segID}`;
    const grp = bagGroupsMap.get(key) || {
      ondID: b.ondID,
      segID: b.segID,
      byPax: new Map<string, SelectedBaggageItem[]>(),
    };
    const arr = grp.byPax.get(b.paxCode) || [];
    arr.push(b);
    grp.byPax.set(b.paxCode, arr);
    bagGroupsMap.set(key, grp);
  });

  const baggageRequestArray = Array.from(bagGroupsMap.values()).map((grp) => ({
    ondID: grp.ondID,
    segID: grp.segID,
    baggageData: Array.from(grp.byPax.entries()).map(([paxCode, items]) => ({
      paxCode,
      selectedBaggage: items.map((it) => ({
        code: it.code,
        description: it.description,
        charge: it.charge,
        currency: it.currency,
        value: it.value,
        unit: it.unit,
        sealed: it.sealed,
        ...(it.supplerSpecific ? { supplerSpecific: it.supplerSpecific } : {}),
      })),
    })),
  }));

  const mealGroupsMap = new Map<
    string,
    { ondID: number; segID: number; byPax: Map<string, SelectedMealItem[]> }
  >();
  session.mealCart.forEach((m) => {
    const key = `${m.ondID}-${m.segID}`;
    const grp = mealGroupsMap.get(key) || {
      ondID: m.ondID,
      segID: m.segID,
      byPax: new Map<string, SelectedMealItem[]>(),
    };
    const arr = grp.byPax.get(m.paxCode) || [];
    arr.push(m);
    grp.byPax.set(m.paxCode, arr);
    mealGroupsMap.set(key, grp);
  });

  const mealRequestArray = Array.from(mealGroupsMap.values()).map((grp) => ({
    ondID: grp.ondID,
    segID: grp.segID,
    mealData: Array.from(grp.byPax.entries()).map(([paxCode, items]) => ({
      paxCode,
      selectedMeals: items.map((it) => ({
        quantity: 1,
        code: it.code,
        name: it.name,
        description: it.description,
        charge: it.charge,
        currency: it.currency,
        sealed: it.sealed,
        ...(it.supplerSpecific ? { supplerSpecific: it.supplerSpecific } : {}),
      })),
    })),
  }));

  const seatGroupsMap = new Map<
    string,
    { ondID: number; segID: number; byPax: Map<string, SelectedSeatItem[]> }
  >();
  session.seatCart.forEach((s) => {
    const key = `${s.ondID}-${s.segID}`;
    const grp = seatGroupsMap.get(key) || {
      ondID: s.ondID,
      segID: s.segID,
      byPax: new Map<string, SelectedSeatItem[]>(),
    };
    const arr = grp.byPax.get(s.paxCode) || [];
    arr.push(s);
    grp.byPax.set(s.paxCode, arr);
    seatGroupsMap.set(key, grp);
  });

  const seatRequestArray = Array.from(seatGroupsMap.values()).map((grp) => ({
    ondID: String(grp.ondID),
    segID: String(grp.segID),
    seatData: Array.from(grp.byPax.entries()).map(([paxCode, items]) => ({
      paxCode,
      selectedSeat: items.map((it) => ({
        seatDesignator: it.seatDesignator,
        charge: String(it.charge),
        sealed: it.sealed,
        ...(it.supplerSpecific ? { supplerSpecific: it.supplerSpecific } : {}),
      })),
    })),
  }));

  const travelerInfo =
    customPassengers && customPassengers.length > 0
      ? customPassengers.map((p) => ({
          code: p.code,
          paxType: p.paxType,
          gender: p.gender,
          salutation: p.salutation,
          givenName: p.givenName,
          surName: p.surName,
        }))
      : generateTravelerList(session.adt, session.chd, session.inf, false);

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [session.supplierCode],
      node: session.node,
      ...(session.searchKey ? { searchKey: session.searchKey } : {}),
      content: {
        command: "FlightValidateAncillaryRQ",
        supplierSpecific: session.supplierSpecific,
        validateAncillaryRequest: {
          adt: session.adt,
          chd: session.chd,
          inf: session.inf,
          tripType: session.tripType,
          travelerInfo,
          segmentGroup: cleanSegments,
          ancillaryDetails: {
            ...(baggageRequestArray.length > 0
              ? { baggageRequests: { baggageRequest: baggageRequestArray } }
              : {}),
            ...(mealRequestArray.length > 0
              ? { mealRequests: { mealRequest: mealRequestArray } }
              : {}),
            ...(seatRequestArray.length > 0
              ? { seatRequests: { seatRequest: seatRequestArray } }
              : {}),
          },
        },
      },
      selectCredential: session.selectCredential,
    },
  };
}

export function buildCreatePnrFromSession(
  session: BookingSessionState,
  customPassengers: EditablePassenger[],
  instantIssue = false
): Record<string, unknown> {
  const ondMap = new Map<
    number,
    {
      originCity: string;
      destinationCity: string;
      duration: string;
      segments: Array<Record<string, unknown>>;
    }
  >();

  session.segmentGroup.forEach((sg, idx) => {
    const flifo = asRecord(sg.flifo);
    const dt = asRecord(flifo.dateTime);
    const loc = asRecord(flifo.location);
    const ftd = asRecord(flifo.flightTypeDetails);
    const ondId = Number(ftd.ondID ?? idx);

    const existing = ondMap.get(ondId) || {
      originCity: String(loc.depAirport || ""),
      destinationCity: String(loc.arrAirport || ""),
      duration: String(sg.duration || flifo.duration || "0200"),
      segments: [],
    };
    existing.destinationCity = String(loc.arrAirport || existing.destinationCity);
    existing.segments.push({
      fareBasis: String(sg.fareBasis || ""),
      depDate: String(dt.depDate || ""),
      depTime: String(dt.depTime || ""),
      arrDate: String(dt.arrDate || ""),
      arrTime: String(dt.arrTime || ""),
      depAirport: String(loc.depAirport || ""),
      arrAirport: String(loc.arrAirport || ""),
      mktgAirline: String(flifo.mktgAirline || ""),
      operAirline: String(flifo.operAirline || ""),
      issuingAirline: String(flifo.issuingAirline || ""),
      flightNo: String(flifo.flightNo || ""),
      cabin: String(flifo.cabin || "Y"),
      rbd: String(flifo.rbd || "Y"),
      stopQuantity: Number(sg.stops || 0),
    });
    ondMap.set(ondId, existing);
  });

  const activePassengers =
    customPassengers.length > 0
      ? customPassengers
      : buildDefaultEditablePassengers(session.adt, session.chd, session.inf);

  const travelers = activePassengers.map((p, idx) => {
    const paxBags = session.baggageCart.filter((b) => b.paxCode === p.code);
    const paxMeals = session.mealCart.filter((m) => m.paxCode === p.code);
    const paxSeats = session.seatCart.filter((s) => s.paxCode === p.code);

    const paxPayload: Record<string, unknown> = {
      paxType: p.paxType,
      gender: p.gender,
      salutation: p.salutation,
      givenName: p.givenName.trim(),
      surName: p.surName.trim(),
      birthDate: p.birthDate.trim(),
      docType: "1",
      documentNumber: p.documentNumber.trim(),
      docIssueCountry: p.docIssueCountry.trim().toUpperCase(),
      expiryDate: p.expiryDate.trim(),
      nationality: p.nationality.trim().toUpperCase(),
      ...(idx === 0 ? { leadPax: true } : {}),
      contact: {
        emailList: [
          {
            emailId: p.email.trim() || "info@flywonder.pk",
            emailType: { id: 1, name: "Personal" },
          },
        ],
        phoneList: [
          {
            number: p.phone.trim() || "3001234567",
            phoneType: { id: 1, name: "Mobile" },
          },
        ],
      },
    };

    if (paxBags.length > 0 || paxMeals.length > 0 || paxSeats.length > 0) {
      const extrasByRoute = new Map<string, Record<string, unknown>>();
      const getRouteEntry = (ondID: number) => {
        const leg = ondMap.get(ondID) || Array.from(ondMap.values())[0];
        const from = leg?.originCity || "DXB";
        const to = leg?.destinationCity || "ISB";
        const key = `${from}-${to}`;
        const entry = extrasByRoute.get(key) || { from, to };
        extrasByRoute.set(key, entry);
        return entry;
      };

      paxSeats.forEach((s) => {
        const entry = getRouteEntry(s.ondID);
        const list = Array.isArray(entry.seat) ? entry.seat : [];
        list.push({
          seatDesignator: s.seatDesignator,
          charge: Number(s.charge || 0),
          currency: s.currency || "PKR",
          sealed: s.sealed,
        });
        entry.seat = list;
      });

      paxMeals.forEach((m) => {
        const entry = getRouteEntry(m.ondID);
        const list = Array.isArray(entry.meal) ? entry.meal : [];
        list.push({
          code: m.code,
          charge: Number(m.charge || 0),
          currency: m.currency || "PKR",
          sealed: m.sealed,
        });
        entry.meal = list;
      });

      paxBags.forEach((b) => {
        const entry = getRouteEntry(b.ondID);
        const list = Array.isArray(entry.baggage) ? entry.baggage : [];
        list.push({
          code: b.code,
          charge: Number(b.charge || 0),
          currency: b.currency || "PKR",
          sealed: b.sealed,
        });
        entry.baggage = list;
      });

      paxPayload.extras = Array.from(extrasByRoute.values());
    }

    return paxPayload;
  });

  return {
    request: {
      service: "FlightRQ",
      supplierCodes: [session.supplierCode],
      node: session.node,
      content: {
        command: "FlightBookRQ",
        supplierSpecific: session.supplierSpecific,
        bookFlightRQ: {
          sealed: session.sealedToken,
          adt: session.adt,
          chd: session.chd,
          inf: session.inf,
          tripType: session.tripType,
          fare: session.fare,
          ...(session.dealCode ? { dealCode: session.dealCode } : {}),
          ondPairs: Array.from(ondMap.values()),
          travelerInfo: travelers,
          paymentMode: 7,
          issue: instantIssue,
          paymentCard: null,
        },
      },
      selectCredential: session.selectCredential,
    },
  };
}