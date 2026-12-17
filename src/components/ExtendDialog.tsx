"use client";

import { useState } from "react";
import { cancelExtension, completeExtension, offerExtension } from "@/lib/actions";
import { bookedNights, customerOf, money, pendingExtension, priceStay, vehicleOf } from "@/lib/derive";
import { addDays, daysOf, gbp, longDay, plainDay, plural, shortDay } from "@/lib/format";
import { extensionLink } from "@/lib/site";
import type { Booking, Extension } from "@/lib/types";
import { Dialog, useData } from "./ui";

/** Choose a new return date; see the extra nights priced and checked against other hires; send the
    customer a link to sign the updated agreement and pay. */
export function ExtendDialog({ booking, open, onClose }: { booking: Booking; open: boolean; onClose: () => void }) {
  const db = useData();
  const [to, setTo] = useState(addDays(booking.to, 2));
  const [error, setError] = useState("");
  const van = vehicleOf(db, booking.vanSlug);
  const c = customerOf(db, booking.customerId);
  if (!van || !c) return null;

  const valid = to > booking.to;
  const taken = bookedNights(db, van.slug, booking.reference);
  const blocked = new Set(van.blockedDates);
  const nights = valid ? daysOf(booking.to, to) : [];
  const clash = nights.find((d) => taken.has(d) || blocked.has(d));
  const clashWith = clash && taken.get(clash);
  const stay = valid ? priceStay(van, booking.to, to) : null;
  const owing = money(db, booking).balance;

  function send() {
    try {
      offerExtension(booking.reference, to);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Extend ${booking.reference}`}>
      <div className="stack extend">
        <p className="muted">{van.name} is due back {longDay(booking.to)}.</p>
        <div className="field">
          <label htmlFor="new-return">New return date</label>
          <input id="new-return" className="input" type="date" min={addDays(booking.to, 1)} value={to} onChange={(e) => { setTo(e.target.value); setError(""); }} />
          <div className="tabs" role="group" aria-label="Quick choices">
            {[1, 2, 3, 7].map((n) => (
              <button key={n} type="button" className="chip" aria-pressed={to === addDays(booking.to, n)} onClick={() => { setTo(addDays(booking.to, n)); setError(""); }}>+{plural(n, "night")}</button>
            ))}
          </div>
        </div>

        {!valid ? <p className="notice bad">Choose a date after {shortDay(booking.to)}.</p>
          : clash ? <p className="notice bad" role="alert">{van.name} isn&apos;t free on {shortDay(clash)}{clashWith ? `: it's booked for ${clashWith.reference}` : ": the date is blocked"}. Choose an earlier return date.</p>
          : stay && <>
            <ul className="rows ext-nights">
              {nights.map((d, i) => <li key={d}><span>{shortDay(d)} night</span><b>{gbp(stay.perNight[i])}</b></li>)}
            </ul>
            <dl className="money-lines">
              <dt>{plural(nights.length, "extra night")}</dt><dd>{gbp(stay.hire)}</dd>
              {owing > 0 && <><dt>Already owing on the hire</dt><dd>{gbp(owing)}</dd></>}
              <dt className="strong">The customer pays</dt><dd className="strong">{gbp(stay.hire + owing)}</dd>
            </dl>
            <p className="muted" style={{ fontSize: ".88rem" }}>{c.email} is emailed a link to sign the updated hire agreement and pay. The extra nights are held for them until then, and the booking changes once they&apos;ve paid.</p>
          </>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="btn btn-primary" type="button" disabled={!valid || !!clash} onClick={send}>Send to customer</button>
          <button className="btn" type="button" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </Dialog>
  );
}

/** Where extensions stand on the booking page: one waiting for the customer, and any confirmed. */
export function ExtensionStatus({ booking }: { booking: Booking }) {
  const db = useData();
  const [copied, setCopied] = useState(false);
  const x = pendingExtension(booking);
  const done = (booking.extensions ?? []).filter((e) => e.status === "confirmed");
  const c = customerOf(db, booking.customerId);
  const van = vehicleOf(db, booking.vanSlug);
  if (!x && !done.length) return null;

  const link = (e: Extension) => extensionLink({
    id: e.id, reference: booking.reference, name: c?.fullName ?? "", email: e.sentTo, van: van?.name ?? "",
    from: e.from, to: e.to, nightly: daysOf(e.from, e.to).map((day, i) => ({ day, price: e.nightly[i] })),
    extra: e.extra, owing: e.due - e.extra, due: e.due, hireTotal: money(db, booking).total + e.extra,
  });

  async function copy(e: Extension) {
    const url = link(e);
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { prompt("Copy the customer's extension link:", url); }
  }

  return (
    <div className="stack ext-status">
      {x && (
        <div className="notice" role="status">
          <p><b>Extension sent {plainDay(x.createdAt)}:</b> return moves from {shortDay(x.from)} to {shortDay(x.to)}, {plural(x.nightly.length, "extra night")}. Waiting for {c?.fullName ?? "the customer"} to sign and pay {gbp(x.due)} through the link emailed to {x.sentTo}. The extra nights are held.</p>
          <div className="form-actions">
            <button className="btn btn-sm" type="button" onClick={() => copy(x)} aria-live="polite">{copied ? "Link copied" : "Copy the customer's link"}</button>
            <button className="btn btn-sm btn-danger" type="button" onClick={() => { if (confirm("Withdraw this extension? The held nights are freed.")) cancelExtension(booking.reference, x.id); }}>Withdraw</button>
            <button className="link-btn" type="button" title="Until the backend is connected the website can't tell the admin, so this plays the customer's part."
              onClick={() => completeExtension(booking.reference, x.id, { name: c?.fullName ?? "Customer", image: demoSignature(c?.fullName ?? "Customer") })}>
              Demo: customer signs and pays
            </button>
          </div>
        </div>
      )}
      {done.slice(-2).map((e) => (
        <p key={e.id} className="notice ok">
          <b>Extended {plainDay(e.confirmedAt!)}:</b> {shortDay(e.from)} to {shortDay(e.to)}, {plural(e.nightly.length, "extra night")}, {gbp(e.due)} paid. The updated hire agreement was signed online and {(booking.emails ?? []).some((m) => m.kind === "extension" && m.status === "sent") ? `emailed to ${e.sentTo}` : `will be emailed to ${e.sentTo} once the backend is connected`}.
        </p>
      ))}
    </div>
  );
}

/** A drawn-looking signature for the demo button, standing in for the one the customer draws online. */
function demoSignature(name: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="120"><text x="16" y="78" font-family="'Segoe Script','Brush Script MT',cursive" font-size="44" fill="#17130f">${name.replace(/[<&>]/g, "")}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
