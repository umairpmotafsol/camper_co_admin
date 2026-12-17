/* Sample records for the admin until camper_co_backend exists. Dates are counted from the
   day the desk is first opened, so the dashboard always has hires out, coming up and returned. */

import vansData from "./vans-data.json";
import { addDays, todayISO } from "./format";
import type { Booking, Customer, CustomerDocument, DB, DamageSheet, DocumentKind, Enquiry, Payment, PhotoShot, Vehicle } from "./types";

const FLEET: Record<string, { registration: string; mileage: number; service: number }> = {
  jack: { registration: "YX17 CCO", mileage: 68420, service: 40 },
  shirley: { registration: "SH18 RLX", mileage: 74980, service: 75 },
  lottie: { registration: "LT19 CAM", mileage: 51300, service: 120 },
  poppy: { registration: "PX20 VAN", mileage: 44120, service: 60 },
  freddie: { registration: "FD21 HME", mileage: 39860, service: 95 },
  millie: { registration: "ML22 HME", mileage: 35640, service: 112 },
  kevin: { registration: "KV23 CAM", mileage: 28910, service: 150 },
  kayden: { registration: "KD24 VAN", mileage: 19430, service: 170 },
  honey: { registration: "HN25 HME", mileage: 14220, service: 200 },
  robyn: { registration: "RB26 CAM", mileage: 8610, service: 230 },
};

const CUSTOMERS: Omit<Customer, "createdAt" | "notes">[] = [
  { id: "c01", fullName: "Barbara Naylor", email: "barbara.naylor@icloud.com", phone: "07700 900114", address1: "8 Boroughgate", address2: "", town: "Otley", postcode: "LS21 1HE" },
  { id: "c02", fullName: "Christine Farrow", email: "cfarrow@yahoo.co.uk", phone: "07700 900226", address1: "41 Grove Road", address2: "", town: "Ilkley", postcode: "LS29 9PS" },
  { id: "c03", fullName: "David Hartley", email: "david.hartley@gmail.com", phone: "07700 900318", address1: "3 Stray Walk", address2: "", town: "Harrogate", postcode: "HG1 4QT" },
  { id: "c04", fullName: "Eileen Barker", email: "eileen.barker@gmail.com", phone: "07700 900402", address1: "17 Harrogate Road", address2: "Alwoodley", town: "Leeds", postcode: "LS17 8DP" },
  { id: "c05", fullName: "Graham Potter", email: "grahampotter@aol.com", phone: "07700 900455", address1: "2 Otley Street", address2: "", town: "Skipton", postcode: "BD23 1QN" },
  { id: "c06", fullName: "Helen Cartwright", email: "helen.cartwright@icloud.com", phone: "07700 900481", address1: "56 Ecclesall Road", address2: "", town: "Sheffield", postcode: "S11 8PX" },
  { id: "c07", fullName: "Janet Molloy", email: "janet.molloy58@outlook.com", phone: "07700 900507", address1: "22 Apperley Road", address2: "", town: "Bradford", postcode: "BD10 9SQ" },
  { id: "c08", fullName: "Margaret Whitfield", email: "m.whitfield@btinternet.com", phone: "07700 900533", address1: "12 Cardigan Road", address2: "Headingley", town: "Leeds", postcode: "LS6 2DD" },
  { id: "c09", fullName: "Michael Sutcliffe", email: "mike.sutcliffe@btinternet.com", phone: "07700 900561", address1: "9 Savile Park Road", address2: "", town: "Halifax", postcode: "HX1 2EN" },
  { id: "c10", fullName: "Peter Briggs", email: "peter.briggs@sky.com", phone: "07700 900588", address1: "31 Water End", address2: "Clifton", town: "York", postcode: "YO30 7AH" },
  { id: "c11", fullName: "Robert Dean", email: "r.dean1957@hotmail.co.uk", phone: "07700 900612", address1: "70 Westgate", address2: "", town: "Wakefield", postcode: "WF1 3QN" },
  { id: "c12", fullName: "Tom Ellison", email: "tom.ellison@outlook.com", phone: "07700 900649", address1: "5 North Street", address2: "", town: "Wetherby", postcode: "LS22 6QS" },
];

const EXTERIOR = ["front", "bonnet", "windscreen", "roof", "nearside", "offside", "rear", "wheels"];
const INTERIOR = ["gas", "fridge", "water", "electrics", "heating", "alarms", "seats", "beds", "bathroom", "storage"];

function sheet(kind: DamageSheet["kind"], date: string, customerName: string, mileage: number): DamageSheet {
  return {
    kind,
    mileage: String(mileage),
    fuel: "full",
    cleanliness: "good",
    date,
    exterior: Object.fromEntries(EXTERIOR.map((k) => [k, { condition: "ok", note: "" }])),
    interior: Object.fromEntries(INTERIOR.map((k) => [k, { check: "ok", note: "" }])),
    photos: [],
    customerName,
    checkedBy: "Jack Howard",
    confirmed: true,
    savedAt: date + "T15:40:00.000Z",
  };
}

/* Sample photos for the demo hire waiting on its damage report: a simple drawn van per angle,
   with a scrape where the in photo shows new damage. Real sheets hold the photos staff take. */
const ANGLES = ["front", "front_left", "nearside", "rear_left", "rear", "rear_right", "offside", "front_right", "windscreen", "roof", "interior", "dashboard"];
const ANGLE_NAMES: Record<string, string> = { front: "Front", front_left: "Front left", nearside: "Left side", rear_left: "Rear left", rear: "Rear", rear_right: "Rear right", offside: "Right side", front_right: "Front right", windscreen: "Windscreen", roof: "Roof", interior: "Living area", dashboard: "Dashboard" };

function samplePhoto(angle: string, stage: "out" | "in", damaged: boolean, date: string): PhotoShot {
  const inside = angle === "interior" || angle === "dashboard";
  const body = inside
    ? `<rect x="60" y="150" width="360" height="110" rx="14" fill="#c9b49b"/><rect x="80" y="110" width="140" height="60" rx="10" fill="#8a6f55"/><rect x="260" y="110" width="140" height="60" rx="10" fill="#8a6f55"/>`
    : `<rect x="70" y="90" width="340" height="150" rx="26" fill="#f4efe9" stroke="#3a332c" stroke-width="4"/><rect x="100" y="112" width="110" height="56" rx="8" fill="#9cc3d5"/><rect x="232" y="112" width="150" height="56" rx="8" fill="#9cc3d5"/><circle cx="140" cy="244" r="26" fill="#2a2622"/><circle cx="340" cy="244" r="26" fill="#2a2622"/>`;
  const scrape = damaged ? `<path d="${inside ? "M150 200 l90 18" : "M250 196 l80 -14 m-70 22 l60 -12"}" stroke="#6b4a2f" stroke-width="5" stroke-linecap="round"/>` : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320"><rect width="480" height="320" fill="${inside ? "#efe4d6" : "#dfe9e4"}"/><rect y="250" width="480" height="70" fill="#b9b2a6"/>${body}${scrape}<rect x="0" y="0" width="480" height="34" fill="rgba(23,19,15,.55)"/><text x="14" y="23" font-family="sans-serif" font-size="16" font-weight="700" fill="#fff">Sample photo · ${ANGLE_NAMES[angle]} · ${stage}</text></svg>`;
  return { image: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg), name: `${angle}-${stage}.jpg`, takenAt: date + "T15:20:00.000Z" };
}

/** The demo hire's out sheet: clean, with a photo for every angle. */
function assessOut(date: string, name: string, mileage: number): DamageSheet {
  return { ...sheet("collection", date, name, mileage), shots: Object.fromEntries(ANGLES.map((a) => [a, samplePhoto(a, "out", false, date)])) };
}

/** The demo hire's in sheet: a scrape and a cracked bumper, a stained cushion, half a tank, needs a clean. */
function assessIn(date: string, name: string, mileage: number): DamageSheet {
  const s = sheet("return", date, name, mileage);
  s.fuel = "half";
  s.cleanliness = "needs_cleaning";
  s.exterior.nearside = { condition: "minor", note: "Scrape on the habitation door, about 15cm" };
  s.exterior.rear = { condition: "major", note: "Cracked rear bumper, left corner" };
  s.interior.beds = { check: "attention", note: "Stain on the rear seat cushion" };
  const hurt = new Set(["nearside", "rear", "rear_left", "interior"]);
  s.shots = Object.fromEntries(ANGLES.map((a) => [a, samplePhoto(a, "in", hurt.has(a), date)]));
  return s;
}

type Plan = {
  ref: string; customer: string; van: string; start: number; nights: number;
  status?: Booking["status"]; paid?: number; pending?: number; out?: "on" | "back";
  /** Returned yesterday with new damage on the in sheet and the deposit still held: the damage report demo. */
  assess?: boolean;
  source?: Booking["source"]; people?: number; agreement?: Booking["agreement"]["status"]; licence?: boolean; notes?: string;
};

const PLANS: Plan[] = [
  { ref: "TC-7QK2MP", customer: "c05", van: "shirley", start: -5, nights: 7, out: "on" },
  { ref: "TC-R4NB8D", customer: "c01", van: "robyn", start: -3, nights: 6, out: "on", people: 5 },
  // Out now and due back today, with money still owed: a test of how a hire on the road looks.
  { ref: "TC-T8WX3N", customer: "c12", van: "kayden", start: -2, nights: 2, out: "on", paid: 150, licence: true },
  { ref: "TC-W2HF6X", customer: "c08", van: "freddie", start: 2, nights: 4, licence: true },
  { ref: "TC-M8DH3L", customer: "c03", van: "millie", start: 4, nights: 5, paid: 200, pending: 400, licence: true, agreement: "draft", notes: "Balance promised by bank transfer before Friday." },
  { ref: "TC-J6TY9A", customer: "c07", van: "jack", start: 6, nights: 3, paid: 60, pending: 120 },
  { ref: "TC-H3PB7N", customer: "c10", van: "honey", start: 9, nights: 4, people: 4 },
  { ref: "TC-P9CW4E", customer: "c06", van: "poppy", start: 15, nights: 5, licence: true },
  { ref: "TC-K5RD2Q", customer: "c11", van: "kevin", start: 18, nights: 7, paid: 300, pending: 540, people: 3, licence: true },
  { ref: "TC-L7FC8S", customer: "c02", van: "lottie", start: 25, nights: 5 },
  { ref: "TC-D4MS6V", customer: "c09", van: "kayden", start: 27, nights: 5, people: 4, licence: true },
  { ref: "TC-U5KD8P", customer: "c04", van: "poppy", start: -5, nights: 4, out: "back", assess: true },
  { ref: "TC-F2WM9B", customer: "c08", van: "freddie", start: -26, nights: 4, out: "back" },
  { ref: "TC-B8DH4T", customer: "c03", van: "millie", start: -49, nights: 4, out: "back" },
  { ref: "TC-Y3TE7G", customer: "c12", van: "jack", start: -66, nights: 3, out: "back" },
  { ref: "TC-N6HC2R", customer: "c06", van: "poppy", start: -89, nights: 4, out: "back" },
  { ref: "TC-S9RD5K", customer: "c11", van: "kevin", start: -129, nights: 7, out: "back", people: 4 },
  { ref: "TC-G5BN3W", customer: "c01", van: "honey", start: -146, nights: 4, out: "back", people: 5 },
  { ref: "TC-V7EB4Z", customer: "c04", van: "lottie", start: 40, nights: 4, source: "website" },
  { ref: "TC-A3TE8U", customer: "c12", van: "millie", start: 35, nights: 3, source: "website" },
];

export function seed(): DB {
  const t = todayISO();
  const vehicles: Vehicle[] = vansData.map((v) => ({
    slug: v.slug,
    name: v.name,
    registration: FLEET[v.slug].registration,
    category: v.category as Vehicle["category"],
    status: v.slug === "honey" ? "in_prep" : "available",
    // Poppy came back yesterday from the damage report demo and is part-way through her clean.
    ...(v.slug === "poppy" ? { prep: { status: "dirty" as const, reference: "TC-U5KD8P", since: addDays(t, -1) + "T11:20:00.000Z", done: ["bathroom", "cassette", "cab"] } } : {}),
    berths: v.berths,
    seats: v.seats,
    transmission: v.transmission as Vehicle["transmission"],
    fuel: v.fuel,
    mileage: FLEET[v.slug].mileage,
    nextService: addDays(t, FLEET[v.slug].service),
    pricePerNight: v.pricePerNight,
    deposit: v.deposit,
    summary: v.summary,
    description: v.description.join("\n\n"),
    photo: `/vans/${v.slug}-1.webp`,
    amenities: v.amenities,
    blockedDates: v.slug === "millie" ? [addDays(t, 14), addDays(t, 15)] : v.slug === "honey" ? [t, addDays(t, 1)] : [],
  }));

  const firstStart: Record<string, number> = {};
  for (const p of PLANS) firstStart[p.customer] = Math.min(firstStart[p.customer] ?? 0, p.start);
  const customers: Customer[] = CUSTOMERS.map((c) => ({
    ...c,
    createdAt: addDays(t, (firstStart[c.id] ?? -50) - 30),
    notes: c.id === "c07" ? "Prefers a call after 5pm." : "",
  }));

  const bookings: Booking[] = [];
  const payments: Payment[] = [];
  let pid = 1;
  for (const p of PLANS) {
    const v = vehicles.find((x) => x.slug === p.van)!;
    const c = customers.find((x) => x.id === p.customer)!;
    const from = addDays(t, p.start);
    const to = addDays(from, p.nights);
    const total = v.pricePerNight * p.nights;
    const status = p.status ?? "confirmed";
    const created = addDays(from, -40);
    const returned = p.out === "back", onHire = p.out === "on";
    bookings.push({
      reference: p.ref,
      customerId: p.customer,
      vanSlug: p.van,
      from,
      to,
      people: p.people ?? 2,
      extraDriver: false,
      pet: false,
      status,
      source: p.source ?? "phone",
      createdAt: created + "T10:00:00.000Z",
      pricePerNight: v.pricePerNight,
      deposit: v.deposit,
      depositStatus: returned && !p.assess ? "refunded" : returned || onHire ? "held" : "not_taken",
      licenceCheck: p.licence || p.out ? { checkedAt: addDays(from, -7), endorsements: 0 } : null,
      agreement: {
        status: p.out ? "signed" : p.agreement ?? "none",
        generatedAt: p.out || p.agreement ? addDays(from, -6) : "",
        sentAt: p.out || p.agreement === "signed" ? addDays(from, -6) : "",
        signedAt: p.out || p.agreement === "signed" ? addDays(from, -5) : "",
      },
      damage: p.out
        ? {
            collection: p.assess ? assessOut(from, c.fullName, v.mileage - 640) : sheet("collection", from, c.fullName, v.mileage - (returned ? 900 : 0)),
            ...(returned ? { return: p.assess ? assessIn(to, c.fullName, v.mileage) : sheet("return", to, c.fullName, v.mileage - 400) } : {}),
          }
        : {},
      notes: p.notes ?? "",
    });
    if (status !== "confirmed") continue;
    const paid = p.paid ?? total;
    payments.push({ id: `p${pid++}`, reference: p.ref, date: addDays(created, 1), kind: paid < total ? "Part payment" : "Hire charge", method: paid < total ? "Bank transfer" : "Stripe", amount: paid, status: "received" });
    if (returned && !p.assess) payments.push({ id: `p${pid++}`, reference: p.ref, date: addDays(to, 2), kind: "Deposit refund", method: "Card", amount: v.deposit, status: "received" });
    if (p.pending) payments.push({ id: `p${pid++}`, reference: p.ref, date: addDays(t, -6), kind: "Balance", method: "Stripe", amount: p.pending, status: "pending" });
  }

  // Documents: every hirer has sent theirs except Janet; a few still wait for a check.
  const documents: CustomerDocument[] = [];
  const toReview: Record<string, DocumentKind[]> = { c10: ["proof_of_address", "licence"], c02: ["photo_id"] };
  const files: Record<DocumentKind, string> = { photo_id: "passport.jpg", proof_of_address: "council-tax-bill.pdf", licence: "driving-licence.jpg" };
  let did = 1;
  for (const c of customers) {
    if (c.id === "c07") continue;
    const own = bookings.filter((b) => b.customerId === c.id).sort((a, b) => b.from.localeCompare(a.from));
    const ref = own[0]?.reference ?? "";
    const uploaded = own.length ? addDays(own[own.length - 1].from, -20) : addDays(t, -30);
    for (const kind of ["photo_id", "proof_of_address", "licence"] as DocumentKind[]) {
      const review = toReview[c.id]?.includes(kind);
      documents.push({
        id: `d${did++}`,
        customerId: c.id,
        reference: ref,
        kind,
        fileName: files[kind],
        size: kind === "proof_of_address" ? 284_000 : 1_460_000,
        uploadedAt: review ? addDays(t, -3) : uploaded,
        status: review ? "to_review" : "verified",
        reviewedAt: review ? "" : addDays(uploaded, 1),
      });
    }
  }

  const enquiries: Enquiry[] = [
    { id: "e1", name: "Priya Shah", email: "priya.shah@gmail.com", phone: "07700 900731", message: "Hi, is Kevin free over Easter weekend? Two adults and two children, we'd like to head to the Lakes.", createdAt: addDays(t, -1) + "T19:12:00.000Z", status: "new" },
    { id: "e2", name: "Owen Hughes", email: "owen.h@outlook.com", phone: "", message: "Do you deliver to Manchester? We'd collect on a Friday evening if not.", createdAt: addDays(t, -2) + "T08:45:00.000Z", status: "new" },
    { id: "e3", name: "Lisa Grant", email: "lisa.grant@yahoo.co.uk", phone: "07700 900744", message: "Can we bring a small dog in Poppy? She's very well behaved.", createdAt: addDays(t, -9) + "T13:20:00.000Z", status: "handled" },
  ];

  return { vehicles, customers, bookings, payments, documents, documentRequests: [], enquiries };
}

export const EXTERIOR_PARTS: { key: string; label: string; hint: string }[] = [
  { key: "front", label: "Front bumper & grille", hint: "Look for scuffs, cracks and missing trim." },
  { key: "bonnet", label: "Bonnet", hint: "Check for dents, stone chips and paint damage." },
  { key: "windscreen", label: "Windscreen & mirrors", hint: "Chips, cracks and mirror casings." },
  { key: "roof", label: "Roof & roof lights", hint: "Use the step ladder. Check vents and aerial." },
  { key: "nearside", label: "Nearside panel (left)", hint: "Panels, wheel arches and the habitation door." },
  { key: "offside", label: "Offside panel (right)", hint: "Panels, wheel arches and the sliding door." },
  { key: "rear", label: "Rear bumper & doors", hint: "Rear doors, bumper, lights and bike rack." },
  { key: "wheels", label: "Wheels & tyres", hint: "Tread depth, sidewalls and spare wheel." },
];

export const INTERIOR_ITEMS: { key: string; label: string }[] = [
  { key: "gas", label: "Gas, hob & grill" },
  { key: "fridge", label: "Fridge" },
  { key: "water", label: "Water, sink & taps" },
  { key: "electrics", label: "Electrics & hook-up" },
  { key: "heating", label: "Heating" },
  { key: "alarms", label: "Smoke & CO alarms" },
  { key: "seats", label: "Seats, belts & table" },
  { key: "beds", label: "Beds & upholstery" },
  { key: "bathroom", label: "Bathroom & shower" },
  { key: "storage", label: "Storage, locks & blinds" },
];
