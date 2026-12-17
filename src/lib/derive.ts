/* Facts worked out from the records: money owed, hire stage, ID status, readiness. */

import { addDays, daysOf, gbp, nightsBetween, todayISO } from "./format";
import type { Booking, Customer, CustomerDocument, DB, DocumentKind, Payment, Vehicle, VehicleStatus } from "./types";

export const EXTRA_DRIVER_FEE = 25;
export const PET_DEPOSIT = 150;
export const REQUIRED_DOCS: DocumentKind[] = ["photo_id", "proof_of_address"];
export const DOC_LABEL: Record<DocumentKind, string> = { photo_id: "Photo ID", proof_of_address: "Proof of address", licence: "Driving licence" };

/** A vehicle's price for one night: its own price for that date, or the standard price. */
export const nightPrice = (v: Vehicle, day: string) => v.prices?.[day] ?? v.pricePerNight;

/** The price of each night of a stay, and the hire charge. */
export function priceStay(v: Vehicle, from: string, to: string) {
  const perNight = daysOf(from, to).map((d) => nightPrice(v, d));
  return { perNight, hire: perNight.reduce((s, n) => s + n, 0) };
}

/** The nightly rate in words: "£120/night", or "£100–£140/night" when it varies by date. */
export function rateText(nightly: number[] | undefined, flat: number) {
  if (!nightly?.length) return `${gbp(flat)}/night`;
  const lo = Math.min(...nightly), hi = Math.max(...nightly);
  return lo === hi ? `${gbp(lo)}/night` : `${gbp(lo)}–${gbp(hi)}/night`;
}

/** A customer's account credit, in pounds. */
export const creditOf = (db: DB, customerId: string) =>
  (db.credits ?? []).filter((c) => c.customerId === customerId).reduce((s, c) => s + c.amount, 0);

/** Back, in sheet done, deposit still held and not yet settled: the team needs to compare the sheets
    and refund in full, refund minus deductions, or keep the deposit. */
export const refundPending = (b: Booking) =>
  b.status === "confirmed" && !!b.damage.return && b.depositStatus === "held" && b.assessment?.status !== "final";

/** The extension waiting for the customer, if there is one. */
export const pendingExtension = (b: Booking) => (b.extensions ?? []).find((x) => x.status === "sent");

export function money(db: DB, b: Booking) {
  const nights = nightsBetween(b.from, b.to);
  const hire = b.nightly?.length ? b.nightly.reduce((s, n) => s + n, 0) : b.pricePerNight * nights;
  const extras = b.extraDriver ? EXTRA_DRIVER_FEE : 0;
  const total = hire + extras;
  // Hire money only: deposit refunds and damage charges are kept apart.
  const charges = db.payments.filter((p) => p.reference === b.reference && p.kind !== "Deposit refund" && p.kind !== "Damage charge");
  const paid = charges.filter((p) => p.status === "received").reduce((s, p) => s + p.amount, 0);
  const requested = charges.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  return { nights, hire, extras, total, paid, requested, balance: Math.max(0, total - paid), deposit: b.deposit + (b.pet ? PET_DEPOSIT : 0) };
}

/** The agreement's state in a few words, for checklists. */
export function agreementDetail(b: Booking) {
  const a = b.agreement;
  if (a.status !== "signed") return a.status === "sent" ? "Sent, awaiting signature" : "Not signed yet";
  if (!a.signature) return "Signed on paper";
  return `Signed by ${a.signature.hirerName}`;
}

/** Where the customer's signed paperwork stands, in a sentence. */
export function paperworkNote(b: Booking, kind: "collection" | "return", email: string) {
  const sent = (b.emails ?? []).filter((e) => e.kind === kind && e.status === "sent").at(-1);
  const waiting = (b.emails ?? []).find((e) => e.kind === kind && e.status === "waiting");
  if (kind === "return") {
    if (waiting) return `The signed return damage sheet will be emailed to ${waiting.to} once the backend is connected.`;
    if (sent) return `The signed return damage sheet was emailed to ${sent.to}.`;
    return `Once the customer signs, the return damage sheet is emailed to ${email}.`;
  }
  if (waiting) return `The signed hire agreement and collection damage sheet will be emailed together to ${waiting.to} once the backend is connected.`;
  if (sent) return `The signed hire agreement and collection damage sheet were emailed to ${sent.to}.`;
  const agreed = !!b.agreement.signature, out = !!b.damage.collection?.signature;
  if (agreed && !out) return `When the collection damage sheet is signed too, both are emailed together to ${email}.`;
  if (out && !agreed) return `When the hire agreement is signed too, both are emailed together to ${email}.`;
  return `Once the hire agreement and the collection damage sheet are both signed, they're emailed together to ${email}.`;
}

export type Stage = "upcoming" | "on_hire" | "returned" | "cancelled";

export function stage(b: Booking, today = todayISO()): Stage {
  if (b.status === "cancelled") return "cancelled";
  if (today < b.from) return "upcoming";
  if (today < b.to || (today === b.to && !b.damage.return)) return "on_hire";
  return "returned";
}

export const STAGE_LABEL: Record<Stage, string> = { upcoming: "Upcoming", on_hire: "On hire", returned: "Returned", cancelled: "Cancelled" };

export type IdStatus = "checked" | "review" | "missing";
export const ID_LABEL: Record<IdStatus, string> = { checked: "Checked", review: "To review", missing: "Missing" };

/** The latest live document of a kind for a customer; rejected ones don't count. */
export function docOf(db: DB, customerId: string, kind: DocumentKind): CustomerDocument | undefined {
  return db.documents
    .filter((d) => d.customerId === customerId && d.kind === kind && d.status !== "rejected")
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))[0];
}

export function idStatus(db: DB, customerId: string): IdStatus {
  const docs = REQUIRED_DOCS.map((k) => docOf(db, customerId, k));
  if (docs.some((d) => !d)) return "missing";
  if (docs.some((d) => d!.status === "to_review")) return "review";
  return "checked";
}

export type Readiness = "ready" | "almost" | "not";
export const READY_LABEL: Record<Readiness, string> = { ready: "Ready to go", almost: "Almost ready", not: "Not ready" };

/** Ready to go once the ID is checked and the balance is clear, as on the prototype. */
export function readiness(db: DB, b: Booking): Readiness {
  const n = Number(idStatus(db, b.customerId) === "checked") + Number(money(db, b).balance === 0);
  return n === 2 ? "ready" : n === 1 ? "almost" : "not";
}

/** The five things to sort before a van leaves the yard. */
export function checklist(db: DB, b: Booking) {
  const id = idStatus(db, b.customerId);
  const m = money(db, b);
  return [
    { key: "docs", label: "Photo ID and proof of address", done: id === "checked", detail: id === "checked" ? "Verified" : id === "review" ? "Uploaded, waiting for a check" : "Not uploaded yet" },
    { key: "licence", label: "Driving licence check", done: !!b.licenceCheck, detail: b.licenceCheck ? `Checked with DVLA, ${b.licenceCheck.endorsements} endorsement${b.licenceCheck.endorsements === 1 ? "" : "s"}` : "Not checked yet" },
    { key: "payment", label: "Payment in full", done: m.balance === 0, detail: m.balance === 0 ? "Hire paid in full" : `£${m.balance.toLocaleString("en-GB")} still to collect` },
    { key: "agreement", label: "Hire agreement", done: b.agreement.status === "signed", detail: agreementDetail(b) },
    { key: "damage", label: "Out sheet", done: !!b.damage.collection?.confirmed, detail: !b.damage.collection ? "Done on the walk-around at collection" : b.damage.collection.signature ? `Signed by ${b.damage.collection.signature.name} at collection` : b.damage.collection.confirmed ? "Signed on paper at collection" : "Saved, waiting for the customer's signature" },
  ];
}

export const customerOf = (db: DB, id: string): Customer | undefined => db.customers.find((c) => c.id === id);
export const vehicleOf = (db: DB, slug: string): Vehicle | undefined => db.vehicles.find((v) => v.slug === slug);
export const bookingsOf = (db: DB, customerId: string) => db.bookings.filter((b) => b.customerId === customerId).sort((a, b) => b.from.localeCompare(a.from));

/** Live bookings hold their nights; cancelled ones don't block the calendar. */
export function bookedNights(db: DB, slug: string, except?: string) {
  const map = new Map<string, Booking>();
  for (const b of db.bookings) {
    if (b.vanSlug !== slug || b.status !== "confirmed" || b.reference === except) continue;
    for (const d of daysOf(b.from, b.to)) map.set(d, b);
    // Nights offered as an extension are held while the customer signs and pays.
    for (const x of b.extensions ?? []) if (x.status === "sent") for (const d of daysOf(x.from, x.to)) map.set(d, b);
  }
  return map;
}

export function clashes(db: DB, slug: string, from: string, to: string, except?: string) {
  const booked = bookedNights(db, slug, except);
  const blocked = new Set(vehicleOf(db, slug)?.blockedDates ?? []);
  return daysOf(from, to).some((d) => booked.has(d) || blocked.has(d));
}

/** On hire while a hire is out; otherwise whatever the admin last set. */
export function vehicleStatus(db: DB, v: Vehicle, today = todayISO()): VehicleStatus {
  if (db.bookings.some((b) => b.vanSlug === v.slug && stage(b, today) === "on_hire")) return "on_hire";
  return v.status === "on_hire" ? "available" : v.status;
}
export const VEHICLE_STATUS_LABEL: Record<VehicleStatus, string> = { available: "Available", on_hire: "On hire", in_prep: "In prep", off_road: "Off road" };

export function customerStats(db: DB, customerId: string) {
  const own = bookingsOf(db, customerId).filter((b) => b.status === "confirmed");
  const today = todayISO();
  const spent = own.reduce((s, b) => s + money(db, b).paid, 0);
  const outstanding = own.filter((b) => stage(b) !== "returned").reduce((s, b) => s + money(db, b).balance, 0);
  const next = own.filter((b) => b.to >= today).sort((a, b) => a.from.localeCompare(b.from))[0];
  return { hires: own.length, spent, outstanding, next };
}

export const inNextDays = (iso: string, days: number, today = todayISO()) => iso >= today && iso <= addDays(today, days);
export const sameMonth = (iso: string, today = todayISO()) => iso.slice(0, 7) === today.slice(0, 7);

/** How a payment was made, in words. A requested balance waits for the customer to use their payment link. */
export const methodLabel = (p: Pick<Payment, "status" | "method">) =>
  p.status === "pending" ? "Payment link sent" : p.method === "Stripe" ? "Online card (Stripe)" : p.method === "Deposit" ? "Kept from deposit" : p.method === "Account credit" ? "Paid with account credit" : p.method;
