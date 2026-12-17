/* Notifications for the bell, worked out from the records. Each one has a stable id so it
   stays hidden once read. The backend will push these instead; the shapes stay the same. */

import { DOC_LABEL, customerOf, money, stage, vehicleOf } from "./derive";
import { addDays, gbp, parseDay, shortDay, todayISO } from "./format";
import type { DB } from "./types";

/** Payments and ID count as overdue once pick-up is this many days away or less. */
export const OVERDUE_DAYS = 30;
/** Kept for the notification wording. */
export const BALANCE_DUE_DAYS = OVERDUE_DAYS;
/** Website bookings made in the last this many days show as new. */
export const NEW_BOOKING_DAYS = 7;

export type NoticeKind = "payment" | "document" | "booking" | "enquiry";

export type Notice = {
  id: string;
  kind: NoticeKind;
  title: string;
  detail: string;
  href: string;
  /** When it happened, ISO day or timestamp. Newest first. */
  at: string;
};

export const NOTICE_LABEL: Record<NoticeKind, string> = { payment: "Payment", document: "Document", booking: "Booking", enquiry: "Enquiry" };

/** Every notification, read or not, newest first. */
export function allNotices(db: DB, today = todayISO()): Notice[] {
  const name = (customerId: string) => customerOf(db, customerId)?.fullName ?? "A customer";
  const list: Notice[] = [];

  for (const b of db.bookings) {
    if (b.status !== "confirmed" || stage(b, today) === "returned") continue;
    const { balance } = money(db, b);
    const dueOn = addDays(b.from, -BALANCE_DUE_DAYS);
    if (balance <= 0 || today < dueOn) continue;
    list.push({
      id: `due:${b.reference}`,
      kind: "payment",
      title: `${gbp(balance)} balance overdue`,
      detail: `${name(b.customerId)} · ${b.reference} · pick-up ${shortDay(b.from)}`,
      href: `/bookings/${b.reference}`,
      at: dueOn,
    });
  }

  for (const d of db.documents) {
    if (d.status !== "to_review") continue;
    list.push({
      id: `doc:${d.id}`,
      kind: "document",
      title: `${DOC_LABEL[d.kind]} uploaded`,
      detail: `${name(d.customerId)} · waiting for your check`,
      href: `/documents?customer=${d.customerId}`,
      at: d.uploadedAt,
    });
  }

  // Website bookings are confirmed straight away; this just lets the team know one came in.
  const since = addDays(today, -NEW_BOOKING_DAYS);
  for (const b of db.bookings) {
    if (b.source !== "website" || b.status !== "confirmed" || b.createdAt.slice(0, 10) < since) continue;
    list.push({
      id: `new:${b.reference}`,
      kind: "booking",
      title: "New booking from the website",
      detail: `${name(b.customerId)} · ${vehicleOf(db, b.vanSlug)?.name ?? b.vanSlug} · ${shortDay(b.from)}`,
      href: `/bookings/${b.reference}`,
      at: b.createdAt,
    });
  }

  for (const e of db.enquiries) {
    if (e.status !== "new") continue;
    list.push({ id: `enq:${e.id}`, kind: "enquiry", title: "New enquiry", detail: `${e.name} · ${e.message}`, href: "/enquiries", at: e.createdAt });
  }

  return list.sort((a, b) => b.at.localeCompare(a.at));
}

/** The notifications still to read. */
export function unreadNotices(db: DB, today = todayISO()) {
  const read = new Set(db.readNotices ?? []);
  return allNotices(db, today).filter((n) => !read.has(n.id));
}

/** "Today", "Yesterday", "3 days ago", or the date. */
export function ago(at: string, today = todayISO()) {
  const days = Math.round((parseDay(today).getTime() - parseDay(at).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return shortDay(at);
}
