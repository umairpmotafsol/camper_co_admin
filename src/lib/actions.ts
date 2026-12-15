"use client";

/* Every change the admin can make. Each one matches an endpoint the backend will offer;
   until then they write to the local store. */

import { clashes, money } from "./derive";
import { nowISO, todayISO } from "./format";
import { update } from "./store";
import type { Booking, Customer, DamageSheet, DB, DocumentKind, PaymentKind, PaymentMethod, RequestStatus, Vehicle } from "./types";

const REF_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = (n: number) => Array.from({ length: n }, () => REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)]).join("");
const findBooking = (db: DB, ref: string) => {
  const b = db.bookings.find((x) => x.reference === ref);
  if (!b) throw new Error(`Booking ${ref} not found`);
  return b;
};

/* ---------- bookings ---------- */

export const setRequestStatus = (ref: string, status: RequestStatus) =>
  update((db) => { findBooking(db, ref).status = status; });

export type NewBooking = {
  customerId: string | null;
  customer: Omit<Customer, "id" | "createdAt" | "notes">;
  vanSlug: string;
  from: string;
  to: string;
  people: number;
  extraDriver: boolean;
  pet: boolean;
};

/** A booking taken by the admin (by phone or in person). It's confirmed straight away. */
export function createBooking(input: NewBooking): string {
  let reference = "";
  update((db) => {
    const van = db.vehicles.find((v) => v.slug === input.vanSlug);
    if (!van) throw new Error("Choose a vehicle.");
    if (clashes(db, van.slug, input.from, input.to)) throw new Error(`${van.name} is booked or blocked for some of those nights.`);
    let customerId = input.customerId;
    if (!customerId) {
      customerId = "c" + code(6).toLowerCase();
      db.customers.push({ id: customerId, ...input.customer, createdAt: todayISO(), notes: "" });
    }
    do reference = "TC-" + code(6); while (db.bookings.some((b) => b.reference === reference));
    db.bookings.push({
      reference, customerId, vanSlug: van.slug, from: input.from, to: input.to, people: input.people,
      extraDriver: input.extraDriver, pet: input.pet, status: "confirmed", source: "phone", createdAt: nowISO(),
      pricePerNight: van.pricePerNight, deposit: van.deposit, depositStatus: "not_taken", licenceCheck: null,
      agreement: { status: "none", generatedAt: "", sentAt: "", signedAt: "" }, damage: {}, notes: "",
    });
  });
  return reference;
}

export const saveBookingNotes = (ref: string, notes: string) => update((db) => { findBooking(db, ref).notes = notes; });

export const recordLicenceCheck = (ref: string, endorsements: number) =>
  update((db) => { findBooking(db, ref).licenceCheck = { checkedAt: todayISO(), endorsements }; });

export function setAgreement(ref: string, step: "generate" | "send" | "sign") {
  update((db) => {
    const a = findBooking(db, ref).agreement;
    const t = todayISO();
    if (step === "generate") { if (a.status === "none") { a.status = "draft"; a.generatedAt = t; } }
    if (step === "send") { a.status = "sent"; a.sentAt = t; a.generatedAt ||= t; }
    if (step === "sign") { a.status = "signed"; a.signedAt = t; a.generatedAt ||= t; }
  });
}

export const saveDamageSheet = (ref: string, sheet: DamageSheet) =>
  update((db) => { findBooking(db, ref).damage[sheet.kind] = { ...sheet, savedAt: nowISO() }; });

/** Take the deposit at collection, or refund it after the return check. */
export function setDeposit(ref: string, to: "held" | "refunded", method: PaymentMethod = "Card") {
  update((db) => {
    const b = findBooking(db, ref);
    b.depositStatus = to;
    if (to === "refunded") {
      db.payments.push({ id: "p" + code(8), reference: ref, date: todayISO(), kind: "Deposit refund", method, amount: money(db, b).deposit, status: "received" });
    }
  });
}

/* ---------- payments ---------- */

export function recordPayment(p: { reference: string; amount: number; method: PaymentMethod; kind: PaymentKind; date: string }) {
  update((db) => {
    const b = findBooking(db, p.reference);
    db.payments.push({ id: "p" + code(8), ...p, status: "received" });
    // A payment taken another way shrinks any balance request still waiting, so nobody is asked twice.
    let over = money(db, b).requested - money(db, b).balance;
    for (const x of db.payments.filter((y) => y.reference === p.reference && y.status === "pending").reverse()) {
      if (over <= 0) break;
      const cut = Math.min(over, x.amount);
      x.amount -= cut;
      over -= cut;
    }
    db.payments = db.payments.filter((y) => !(y.status === "pending" && y.amount <= 0));
  });
}

/** Ask for whatever is still owed, shown as a pending payment until it arrives. The customer pays it online
    through the payment link (see payLink), or another way that the admin then marks as received. */
export function requestBalance(ref: string) {
  update((db) => {
    const b = findBooking(db, ref);
    const m = money(db, b);
    const due = m.balance - m.requested;
    if (due > 0) db.payments.push({ id: "p" + code(8), reference: ref, date: todayISO(), kind: "Balance", method: "Stripe", amount: due, status: "pending" });
  });
}

export const markPaymentReceived = (id: string, method: PaymentMethod) =>
  update((db) => {
    const p = db.payments.find((x) => x.id === id);
    if (p) { p.status = "received"; p.method = method; p.date = todayISO(); }
  });

/* ---------- customers ---------- */

export function addCustomer(c: Omit<Customer, "id" | "createdAt" | "notes">): string {
  const id = "c" + code(6).toLowerCase();
  update((db) => { db.customers.push({ ...c, id, createdAt: todayISO(), notes: "" }); });
  return id;
}

export const updateCustomer = (id: string, fields: Partial<Omit<Customer, "id" | "createdAt">>) =>
  update((db) => { Object.assign(db.customers.find((c) => c.id === id)!, fields); });

/* ---------- documents ---------- */

export const reviewDocument = (id: string, status: "verified" | "rejected") =>
  update((db) => {
    const d = db.documents.find((x) => x.id === id);
    if (d) { d.status = status; d.reviewedAt = todayISO(); }
  });

export const requestDocuments = (customerId: string, kinds: DocumentKind[]) =>
  update((db) => {
    db.documentRequests = db.documentRequests.filter((r) => !(r.customerId === customerId && kinds.includes(r.kind)));
    kinds.forEach((kind) => db.documentRequests.push({ customerId, kind, requestedAt: todayISO() }));
  });

/* ---------- vehicles ---------- */

export type VehicleFields = Omit<Vehicle, "slug" | "blockedDates" | "amenities">;
const VEHICLE_FIELDS = ["name", "registration", "category", "status", "berths", "seats", "transmission", "fuel", "mileage", "nextService", "pricePerNight", "deposit", "summary", "description", "photo"] as const satisfies readonly (keyof VehicleFields)[];

/** The parts of a vehicle the edit form owns. Blocked dates are changed separately, so saving never overwrites them. */
export const vehicleFields = (v: VehicleFields): VehicleFields =>
  Object.fromEntries(VEHICLE_FIELDS.map((k) => [k, v[k]])) as VehicleFields;

export function saveVehicle(slug: string, fields: VehicleFields) {
  update((db) => { Object.assign(db.vehicles.find((v) => v.slug === slug)!, vehicleFields(fields)); });
}

export function addVehicle(fields: VehicleFields): string {
  const base = fields.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "van";
  let slug = base;
  update((db) => {
    for (let i = 2; db.vehicles.some((v) => v.slug === slug); i++) slug = `${base}-${i}`;
    db.vehicles.push({ ...fields, slug, amenities: [], blockedDates: [] });
  });
  return slug;
}

export function toggleBlock(slug: string, day: string) {
  update((db) => {
    const v = db.vehicles.find((x) => x.slug === slug)!;
    v.blockedDates = v.blockedDates.includes(day) ? v.blockedDates.filter((d) => d !== day) : [...v.blockedDates, day].sort();
  });
}

/** Release every blocked date from today onwards in a month ("YYYY-MM"). Past blocks stay as a record. */
export const clearMonthBlocks = (month: string) =>
  update((db) => {
    const t = todayISO();
    db.vehicles.forEach((v) => { v.blockedDates = v.blockedDates.filter((d) => !d.startsWith(month) || d < t); });
  });

/* ---------- enquiries ---------- */

export const setEnquiryStatus = (id: string, status: "new" | "handled") =>
  update((db) => { const e = db.enquiries.find((x) => x.id === id); if (e) e.status = status; });

export type { Booking };

/* ---------- notifications ---------- */

/** Mark notifications as read, which takes them off the bell and the notifications page. */
export const markNoticesRead = (ids: string[]) =>
  update((db) => { db.readNotices = [...new Set([...(db.readNotices ?? []), ...ids])]; });
