/* Facts worked out from the records: money owed, hire stage, ID status, readiness. */

import { addDays, daysOf, nightsBetween, todayISO } from "./format";
import type { Booking, Customer, CustomerDocument, DB, DocumentKind, Payment, Vehicle, VehicleStatus } from "./types";

export const EXTRA_DRIVER_FEE = 25;
export const PET_DEPOSIT = 150;
export const REQUIRED_DOCS: DocumentKind[] = ["photo_id", "proof_of_address"];
export const DOC_LABEL: Record<DocumentKind, string> = { photo_id: "Photo ID", proof_of_address: "Proof of address", licence: "Driving licence" };

export function money(db: DB, b: Booking) {
  const nights = nightsBetween(b.from, b.to);
  const hire = b.pricePerNight * nights;
  const extras = b.extraDriver ? EXTRA_DRIVER_FEE : 0;
  const total = hire + extras;
  const charges = db.payments.filter((p) => p.reference === b.reference && p.kind !== "Deposit refund");
  const paid = charges.filter((p) => p.status === "received").reduce((s, p) => s + p.amount, 0);
  const requested = charges.filter((p) => p.status === "pending").reduce((s, p) => s + p.amount, 0);
  return { nights, hire, extras, total, paid, requested, balance: Math.max(0, total - paid), deposit: b.deposit + (b.pet ? PET_DEPOSIT : 0) };
}

export type Stage = "request" | "upcoming" | "on_hire" | "returned" | "cancelled";

export function stage(b: Booking, today = todayISO()): Stage {
  if (b.status === "cancelled") return "cancelled";
  if (b.status === "pending") return "request";
  if (today < b.from) return "upcoming";
  if (today < b.to || (today === b.to && !b.damage.return)) return "on_hire";
  return "returned";
}

export const STAGE_LABEL: Record<Stage, string> = { request: "New request", upcoming: "Upcoming", on_hire: "On hire", returned: "Returned", cancelled: "Cancelled" };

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
    { key: "agreement", label: "Hire agreement", done: b.agreement.status === "signed", detail: { none: "Not generated yet", draft: "Draft generated, not sent", sent: "Sent, awaiting signature", signed: "Signed" }[b.agreement.status] },
    { key: "damage", label: "Damage sheet", done: !!b.damage.collection, detail: b.damage.collection ? "Completed at collection" : "Done on the walk-around at collection" },
  ];
}

export const customerOf = (db: DB, id: string): Customer | undefined => db.customers.find((c) => c.id === id);
export const vehicleOf = (db: DB, slug: string): Vehicle | undefined => db.vehicles.find((v) => v.slug === slug);
export const bookingsOf = (db: DB, customerId: string) => db.bookings.filter((b) => b.customerId === customerId).sort((a, b) => b.from.localeCompare(a.from));

/** Live bookings hold their nights; cancelled ones and requests don't block the calendar. */
export function bookedNights(db: DB, slug: string, except?: string) {
  const map = new Map<string, Booking>();
  for (const b of db.bookings) {
    if (b.vanSlug !== slug || b.status !== "confirmed" || b.reference === except) continue;
    for (const d of daysOf(b.from, b.to)) map.set(d, b);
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
  p.status === "pending" ? "Payment link sent" : p.method === "Stripe" ? "Online card (Stripe)" : p.method;
