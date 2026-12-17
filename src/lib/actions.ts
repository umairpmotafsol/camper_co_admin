"use client";

/* Every change the admin can make. Each one matches an endpoint the backend will offer;
   until then they write to the local store. */

import { clashes, creditOf, money, pendingExtension, priceStay, rateText } from "./derive";
import { daysOf, nowISO, todayISO } from "./format";
import { update } from "./store";
import { sampleAiCheck } from "./inspection";
import { PREP_ITEMS } from "./prep";
import type { Assessment, Booking, Charge, Customer, DamageSheet, DB, Finding, SettleOutcome, DocumentKind, PaperworkEmail, PaymentKind, PaymentMethod, Vehicle } from "./types";

const REF_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = (n: number) => Array.from({ length: n }, () => REF_CHARS[Math.floor(Math.random() * REF_CHARS.length)]).join("");
const findBooking = (db: DB, ref: string) => {
  const b = db.bookings.find((x) => x.reference === ref);
  if (!b) throw new Error(`Booking ${ref} not found`);
  return b;
};

/* ---------- bookings ---------- */

/** Cancel a booking and free its dates, either keeping what was paid or turning some or all of it
    into account credit for the customer's next hire. Waiting payment links and extensions are withdrawn. */
export function cancelBooking(ref: string, outcome: "no_refund" | "credit" = "no_refund", credit = 0, note = "") {
  update((db) => {
    const b = findBooking(db, ref);
    if (b.status === "cancelled") throw new Error(`${ref} is already cancelled.`);
    const paid = money(db, b).paid;
    const amount = outcome === "credit" ? Math.round(credit) : 0;
    if (outcome === "credit" && (amount < 1 || amount > paid)) throw new Error(`Credit can be between £1 and the £${paid.toLocaleString("en-GB")} paid.`);
    b.status = "cancelled";
    b.cancellation = { at: nowISO(), outcome, credit: amount, note: note.trim() };
    db.payments = db.payments.filter((p) => !(p.reference === ref && p.status === "pending"));
    for (const x of b.extensions ?? []) if (x.status === "sent") x.status = "cancelled";
    if (amount) addCreditEntry(db, b.customerId, amount, "Booking cancelled", ref);
    b.emails = [...(b.emails ?? []), { kind: "cancellation", to: emailOf(db, b), documents: [amount ? `Cancellation confirmation, £${amount.toLocaleString("en-GB")} added as account credit` : "Cancellation confirmation"], status: "waiting", queuedAt: nowISO() }];
  });
}

function addCreditEntry(db: DB, customerId: string, amount: number, reason: string, reference?: string) {
  db.credits = [...(db.credits ?? []), { id: "cr" + code(6).toLowerCase(), customerId, amount, reason, reference, at: nowISO() }];
}

/** Add or take away account credit by hand, for goodwill or a correction. Credit can't go below zero. */
export const adjustCredit = (customerId: string, amount: number, reason: string) =>
  update((db) => {
    if (!amount || !reason.trim()) throw new Error("Enter an amount and a reason.");
    if (creditOf(db, customerId) + amount < 0) throw new Error("That would take the credit below zero.");
    addCreditEntry(db, customerId, Math.round(amount), reason.trim());
  });

/** Use account credit towards a booking: recorded as a payment, and taken off the customer's credit. */
export function applyCredit(ref: string, amount: number) {
  update((db) => {
    const b = findBooking(db, ref);
    const available = creditOf(db, b.customerId);
    const owed = money(db, b).balance;
    amount = Math.round(amount);
    if (amount < 1 || amount > available || amount > owed) throw new Error(`Credit can be between £1 and £${Math.min(available, owed).toLocaleString("en-GB")}.`);
    db.payments.push({ id: "p" + code(8), reference: ref, date: todayISO(), kind: "Part payment", method: "Account credit", amount, status: "received" });
    addCreditEntry(db, b.customerId, -amount, "Used on a booking", ref);
    trimRequests(db, b);
  });
}

/** Bring a cancelled booking back, as long as its dates are still free. Credit it gave the customer
    is taken back, so it can't be both restored and spent; if that credit is already used, it can't be. */
export const restoreBooking = (ref: string) =>
  update((db) => {
    const b = findBooking(db, ref);
    if (clashes(db, b.vanSlug, b.from, b.to, b.reference)) throw new Error(`These dates have been booked or blocked since ${ref} was cancelled, so it can't be restored.`);
    const given = b.cancellation?.credit ?? 0;
    if (given > creditOf(db, b.customerId)) throw new Error(`The £${given.toLocaleString("en-GB")} credit from this cancellation has already been used, so it can't be restored.`);
    if (given) addCreditEntry(db, b.customerId, -given, "Booking restored, credit taken back", ref);
    b.status = "confirmed";
    delete b.cancellation;
  });

export type NewBooking = {
  customerId: string | null;
  customer: Omit<Customer, "id" | "createdAt" | "notes">;
  vanSlug: string;
  from: string;
  to: string;
  people: number;
  extraDriver: boolean;
  pet: boolean;
  /** Account credit to put towards the new booking. */
  credit?: number;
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
      pricePerNight: van.pricePerNight, nightly: priceStay(van, input.from, input.to).perNight, deposit: van.deposit, depositStatus: "not_taken", licenceCheck: null,
      agreement: { status: "none", generatedAt: "", sentAt: "", signedAt: "" }, damage: {}, notes: "",
    });
    const b = db.bookings[db.bookings.length - 1];
    const use = Math.round(input.credit ?? 0);
    if (use > 0) {
      if (use > creditOf(db, customerId) || use > money(db, b).total) throw new Error("That's more credit than the customer has, or more than the booking costs.");
      db.payments.push({ id: "p" + code(8), reference, date: todayISO(), kind: "Part payment", method: "Account credit", amount: use, status: "received" });
      addCreditEntry(db, customerId, -use, "Used on a new booking", reference);
    }
  });
  return reference;
}

export const saveBookingNotes = (ref: string, notes: string) => update((db) => { findBooking(db, ref).notes = notes; });

export const recordLicenceCheck = (ref: string, endorsements: number) =>
  update((db) => { findBooking(db, ref).licenceCheck = { checkedAt: todayISO(), endorsements }; });

/** The hirer signs the agreement on screen. It is saved to the booking with the charges as they stand,
    and a signed copy waits to be emailed to the customer (the backend sends it and marks it sent). */
export function signAgreement(ref: string, s: { hirerName: string; image: string; staffName: string }) {
  update((db) => {
    const b = findBooking(db, ref);
    const c = db.customers.find((x) => x.id === b.customerId);
    if (!c) throw new Error("Customer not found");
    if (!s.image || !s.hirerName.trim() || !s.staffName.trim()) throw new Error("The agreement needs a signature and both names.");
    const m = money(db, b);
    const now = nowISO();
    b.agreement = {
      ...b.agreement,
      status: "signed",
      generatedAt: b.agreement.generatedAt || todayISO(),
      signedAt: todayISO(),
      signature: { hirerName: s.hirerName.trim(), image: s.image, staffName: s.staffName.trim(), signedAt: now },
      snapshot: {
        nights: m.nights, pricePerNight: b.pricePerNight, rate: rateText(b.nightly, b.pricePerNight), hire: m.hire, extras: m.extras, total: m.total, paid: m.paid, balance: m.balance, deposit: m.deposit,
        address: [c.address1, c.address2, c.town, c.postcode].filter(Boolean).join(", "),
      },
    };
    queuePaperwork(b, c.email);
  });
}

/** Keep the customer's paperwork emails in step with what has been signed: the agreement and the
    collection sheet go together once both are signed; the return sheet goes on its own. An email
    already sent stays in the record; one still waiting is dropped if a signature is cancelled. */
function queuePaperwork(b: Booking, to: string) {
  // Other emails (the damage report) are left alone; collection and return ones are worked out again.
  const emails = (b.emails ?? []).filter((e) => e.status === "sent" || (e.kind !== "collection" && e.kind !== "return"));
  const sent = (kind: PaperworkEmail["kind"], at: string) => emails.some((e) => e.kind === kind && (e.sentAt ?? "") >= at);
  const agreed = b.agreement.signature;
  const out = b.damage.collection?.signature;
  if (agreed && out) {
    const latest = [agreed.signedAt, out.signedAt].sort().at(-1)!;
    if (!sent("collection", latest)) emails.push({ kind: "collection", to, documents: ["Hire agreement", "Collection damage sheet"], status: "waiting", queuedAt: nowISO() });
  }
  const back = b.damage.return?.signature;
  if (back && !sent("return", back.signedAt)) emails.push({ kind: "return", to, documents: ["Return damage sheet"], status: "waiting", queuedAt: nowISO() });
  b.emails = emails;
}

const emailOf = (db: DB, b: Booking) => db.customers.find((c) => c.id === b.customerId)?.email ?? "";

/** Save a damage sheet. With a signature it's the customer's signed copy, and may complete an email. */
export const saveDamageSheet = (ref: string, sheet: DamageSheet) =>
  update((db) => {
    const b = findBooking(db, ref);
    b.damage[sheet.kind] = { ...sheet, confirmed: !!sheet.signature || sheet.confirmed, savedAt: nowISO() };
    queuePaperwork(b, emailOf(db, b));
    // The van is back: it needs cleaning before it goes out again.
    const v = db.vehicles.find((x) => x.slug === b.vanSlug);
    if (sheet.kind === "return" && v && v.prep?.reference !== ref) v.prep = { status: "dirty", reference: ref, since: nowISO(), done: [] };
  });

/* ---------- prep after a hire ---------- */

/** Tick or untick a prep job. When every job is ticked the van is ready; unticking one makes it dirty again. */
export function togglePrep(slug: string, key: string) {
  update((db) => {
    const v = db.vehicles.find((x) => x.slug === slug);
    if (!v) return;
    const p = v.prep ?? { status: "dirty", since: nowISO(), done: [] };
    p.done = p.done.includes(key) ? p.done.filter((k) => k !== key) : [...p.done, key];
    const all = PREP_ITEMS.every((i) => p.done.includes(i.key));
    if (all && p.status !== "ready") { p.status = "ready"; p.readyAt = nowISO(); }
    if (!all) { p.status = "dirty"; delete p.readyAt; }
    v.prep = p;
  });
}

export const tickAllPrep = (slug: string) =>
  update((db) => {
    const v = db.vehicles.find((x) => x.slug === slug);
    if (v) v.prep = { ...(v.prep ?? { since: nowISO() }), status: "ready", done: PREP_ITEMS.map((i) => i.key), readyAt: nowISO() };
  });

/** Put a van back to dirty by hand, for example after owner use. */
export const markDirty = (slug: string) =>
  update((db) => {
    const v = db.vehicles.find((x) => x.slug === slug);
    if (v) v.prep = { status: "dirty", since: nowISO(), done: [] };
  });

/** Cancel the customer's signature on a damage sheet so it can be corrected and signed again. */
export const voidDamageSignature = (ref: string, kind: DamageSheet["kind"]) =>
  update((db) => {
    const b = findBooking(db, ref);
    const s = b.damage[kind];
    if (s) { delete s.signature; s.confirmed = false; }
    queuePaperwork(b, emailOf(db, b));
  });

/** Cancel a signature, for example when the hire changes, so the hirer can sign a fresh copy. */
export const voidAgreement = (ref: string) =>
  update((db) => {
    const b = findBooking(db, ref);
    b.agreement = { status: "draft", generatedAt: b.agreement.generatedAt || todayISO(), sentAt: "", signedAt: "" };
    queuePaperwork(b, emailOf(db, b));
  });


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

/* ---------- extending a hire ---------- */

/** Offer extra nights: the dates are held and the customer is emailed a link to sign the updated
    agreement and pay the extra nights plus anything already owing. */
export function offerExtension(ref: string, to: string) {
  let id = "";
  update((db) => {
    const b = findBooking(db, ref);
    const van = db.vehicles.find((v) => v.slug === b.vanSlug);
    if (!van) throw new Error("Vehicle not found");
    if (b.status !== "confirmed") throw new Error("Only a live booking can be extended.");
    if (pendingExtension(b)) throw new Error("There's already an extension waiting for the customer. Cancel it first.");
    if (to <= b.to) throw new Error("Choose a return date after the current one.");
    if (clashes(db, van.slug, b.to, to, b.reference)) throw new Error(`${van.name} is booked or blocked on some of those nights.`);
    const { perNight, hire } = priceStay(van, b.to, to);
    const owing = money(db, b).balance;
    id = "x" + code(6).toLowerCase();
    const email = emailOf(db, b);
    b.extensions = [...(b.extensions ?? []), { id, from: b.to, to, nightly: perNight, extra: hire, due: hire + owing, status: "sent", sentTo: email, createdAt: nowISO() }];
    b.emails = [...(b.emails ?? []), { kind: "extension_offer", to: email, documents: [`Extension to ${to}: sign and pay £${(hire + owing).toLocaleString("en-GB")}`], status: "waiting", queuedAt: nowISO() }];
  });
  return id;
}

/** Withdraw an extension the customer hasn't confirmed. The held dates are freed. */
export const cancelExtension = (ref: string, id: string) =>
  update((db) => {
    const b = findBooking(db, ref);
    const x = b.extensions?.find((e) => e.id === id && e.status === "sent");
    if (x) x.status = "cancelled";
    b.emails = (b.emails ?? []).filter((e) => !(e.kind === "extension_offer" && e.status === "waiting"));
  });

/** The customer signed and paid. The backend calls this from Stripe's webhook: the return date and
    nightly prices move on, the payment is recorded, and the signed updated agreement replaces the old
    one and is emailed to them. */
export function completeExtension(ref: string, id: string, signature: { name: string; image: string }) {
  update((db) => {
    const b = findBooking(db, ref);
    const x = b.extensions?.find((e) => e.id === id);
    if (!x || x.status !== "sent") throw new Error("This extension isn't waiting for the customer.");
    const nights = daysOf(b.from, b.to).length;
    b.nightly = [...(b.nightly?.length ? b.nightly : Array(nights).fill(b.pricePerNight)), ...x.nightly];
    b.to = x.to;
    const now = nowISO();
    x.status = "confirmed";
    x.confirmedAt = now;
    db.payments.push({ id: "p" + code(8), reference: ref, date: todayISO(), kind: "Extension", method: "Stripe", amount: x.due, status: "received" });
    trimRequests(db, b);
    // The old agreement is kept; the new one carries the customer's online signature and the new dates.
    if (b.agreement.status !== "none") b.agreementHistory = [...(b.agreementHistory ?? []), b.agreement];
    const m = money(db, b);
    const c = db.customers.find((y) => y.id === b.customerId);
    b.agreement = {
      status: "signed", generatedAt: todayISO(), sentAt: "", signedAt: todayISO(),
      signature: { hirerName: signature.name, image: signature.image, staffName: "Signed online", signedAt: now },
      snapshot: { nights: m.nights, pricePerNight: b.pricePerNight, rate: rateText(b.nightly, b.pricePerNight), hire: m.hire, extras: m.extras, total: m.total, paid: m.paid, balance: m.balance, deposit: m.deposit,
        address: c ? [c.address1, c.address2, c.town, c.postcode].filter(Boolean).join(", ") : "" },
    };
    b.emails = [...(b.emails ?? []).filter((e) => !(e.kind === "extension_offer" && e.status === "waiting")),
      { kind: "extension", to: x.sentTo, documents: ["Updated hire agreement", "Payment receipt"], status: "waiting", queuedAt: now }];
  });
}

/** After a payment, shrink any payment request still waiting so nobody is asked twice. */
function trimRequests(db: DB, b: Booking) {
  let over = money(db, b).requested - money(db, b).balance;
  for (const x of db.payments.filter((y) => y.reference === b.reference && y.status === "pending" && y.kind !== "Damage charge").reverse()) {
    if (over <= 0) break;
    const cut = Math.min(over, x.amount);
    x.amount -= cut;
    over -= cut;
  }
  db.payments = db.payments.filter((y) => !(y.status === "pending" && y.amount <= 0));
}

/* ---------- damage report after the return ---------- */

const blankAssessment = (): Assessment => ({ status: "draft", findings: [], charges: [], notes: "" });
function draftOf(b: Booking) {
  b.assessment ??= blankAssessment();
  if (b.assessment.status === "final") throw new Error("This damage report is finalised.");
  return b.assessment;
}

/** Run the photo check over the out and in photos. The backend will call the AI model; until then
    sampleAiCheck stands in. Findings already decided on keep their decision. */
export const runAiCheck = (ref: string) =>
  update((db) => {
    const b = findBooking(db, ref);
    const out = b.damage.collection, back = b.damage.return;
    if (!out || !back) throw new Error("The AI check needs both the out and in sheets.");
    const a = draftOf(b);
    const before = new Map(a.findings.map((f) => [f.area + f.title, f.state]));
    a.findings = sampleAiCheck(out, back).map((f) => ({ ...f, state: before.get(f.area + f.title) ?? "new" }));
    a.checkedAt = nowISO();
  });

/** Accept a finding (it becomes a charge) or dismiss it. */
export const decideFinding = (ref: string, id: string, state: Finding["state"], amount?: number) =>
  update((db) => {
    const a = draftOf(findBooking(db, ref));
    const f = a.findings.find((x) => x.id === id);
    if (!f) return;
    f.state = state;
    a.charges = a.charges.filter((c) => c.id !== `ai-${id}`);
    if (state === "added") a.charges.push({ id: `ai-${id}`, label: `${f.area}: ${f.title}`, amount: amount ?? f.suggested, source: "ai" });
  });

export const addCharge = (ref: string, c: Omit<Charge, "id">) =>
  update((db) => {
    if (!c.label.trim() || !(c.amount > 0)) throw new Error("A charge needs a description and an amount.");
    draftOf(findBooking(db, ref)).charges.push({ ...c, label: c.label.trim(), id: "c" + code(6) });
  });

export const removeCharge = (ref: string, id: string) =>
  update((db) => {
    const a = draftOf(findBooking(db, ref));
    a.charges = a.charges.filter((c) => c.id !== id);
    const f = a.findings.find((x) => `ai-${x.id}` === id);
    if (f) f.state = "new";
  });

export const saveAssessmentNotes = (ref: string, notes: string) =>
  update((db) => { draftOf(findBooking(db, ref)).notes = notes; });

/** What settling would do, for each way of settling. "deduct": charges come out of a held deposit, the
    rest is refunded, and anything the deposit doesn't cover is asked for. "full": the whole deposit
    back, charges waived. "none": the whole deposit is kept. */
export function settlement(total: number, held: number, outcome: SettleOutcome) {
  if (outcome === "full") return { kept: 0, refunded: held, due: 0 };
  if (outcome === "none") return { kept: held, refunded: 0, due: 0 };
  const kept = Math.min(total, held);
  return { kept, refunded: held - kept, due: total - kept };
}

/** Settle the deposit after the return and email the customer the report. */
export function finaliseAssessment(ref: string, outcome: SettleOutcome = "deduct") {
  update((db) => {
    const b = findBooking(db, ref);
    const a = draftOf(b);
    const m = money(db, b);
    const total = outcome === "full" ? 0 : a.charges.reduce((s, c) => s + c.amount, 0);
    const held = b.depositStatus === "held" ? m.deposit : 0;
    if (outcome === "none" && !a.notes.trim()) throw new Error("Add a note for the customer saying why the deposit isn't being refunded.");
    const { kept, refunded, due } = settlement(total, held, outcome);
    const t = todayISO();
    if (kept) db.payments.push({ id: "p" + code(8), reference: ref, date: t, kind: "Damage charge", method: "Deposit", amount: kept, status: "received" });
    if (refunded) db.payments.push({ id: "p" + code(8), reference: ref, date: t, kind: "Deposit refund", method: "Card", amount: refunded, status: "received" });
    if (due) db.payments.push({ id: "p" + code(8), reference: ref, date: t, kind: "Damage charge", method: "Stripe", amount: due, status: "pending" });
    if (held) b.depositStatus = kept ? "settled" : "refunded";
    Object.assign(a, { status: "final", finalisedAt: nowISO(), kept, refunded, due, outcome });
    b.emails = [...(b.emails ?? []), { kind: "charges", to: emailOf(db, b), documents: total ? ["Damage report", "Charges and deposit statement"] : ["Return report, no charges"], status: "waiting", queuedAt: nowISO() }];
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

export type VehicleFields = Omit<Vehicle, "slug" | "blockedDates" | "amenities" | "prices" | "prep">;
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

/** Set the nightly price on some dates, or put them back to the standard price (price null).
    Bookings already made keep the prices they were booked at. */
export function setPrices(slug: string, days: string[], price: number | null) {
  update((db) => {
    const v = db.vehicles.find((x) => x.slug === slug);
    if (!v) throw new Error("Vehicle not found");
    const prices = { ...(v.prices ?? {}) };
    for (const d of days) {
      if (price === null || price === v.pricePerNight) delete prices[d];
      else prices[d] = price;
    }
    v.prices = prices;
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
