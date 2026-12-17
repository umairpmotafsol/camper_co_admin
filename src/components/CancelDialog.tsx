"use client";

import { useState } from "react";
import { applyCredit, cancelBooking } from "@/lib/actions";
import { creditOf, customerOf, money } from "@/lib/derive";
import { gbp, plainDay } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { Dialog, useData } from "./ui";

/** Cancel a booking: keep what was paid, or turn some or all of it into account credit. */
export function CancelDialog({ booking, open, onClose }: { booking: Booking; open: boolean; onClose: () => void }) {
  const db = useData();
  const paid = money(db, booking).paid;
  const name = customerOf(db, booking.customerId)?.fullName ?? "the customer";
  const [outcome, setOutcome] = useState<"no_refund" | "credit">(paid > 0 ? "credit" : "no_refund");
  const [amount, setAmount] = useState(String(paid));
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const value = Number(amount);
  const tooMuch = outcome === "credit" && value > paid;
  const valid = outcome === "no_refund" || (value >= 1 && value <= paid);

  function go() {
    try {
      cancelBooking(booking.reference, outcome, value, note);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={`Cancel ${booking.reference}`}>
      <div className="stack cancel-dlg">
        <p className="muted">{name} has paid {gbp(paid)} towards this hire. Cancelling frees the dates and withdraws any payment link still waiting.</p>
        <fieldset className="choice">
          <legend className="visually-hidden">What happens to the money paid</legend>
          <label className={outcome === "no_refund" ? "is-on" : undefined}>
            <input type="radio" name="outcome" checked={outcome === "no_refund"} onChange={() => { setOutcome("no_refund"); setError(""); }} />
            <span><b>Cancel, no refund</b><small>The {gbp(paid)} paid is kept.</small></span>
          </label>
          <label className={outcome === "credit" ? "is-on" : undefined} aria-disabled={paid === 0}>
            <input type="radio" name="outcome" disabled={paid === 0} checked={outcome === "credit"} onChange={() => { setOutcome("credit"); setError(""); }} />
            <span><b>Cancel and add credit to {name}&apos;s account</b><small>{paid ? "They can put it towards a future hire." : "Nothing has been paid, so there's nothing to credit."}</small></span>
          </label>
        </fieldset>
        {outcome === "credit" && (
          <div className={"field" + (tooMuch ? " has-error" : "")}>
            <label htmlFor="credit-amount">Credit to add</label>
            <span className="money-field"><span aria-hidden="true">£</span>
              <input id="credit-amount" className="input" inputMode="numeric" value={amount} onChange={(e) => { setAmount(e.target.value.replace(/\D/g, "")); setError(""); }} />
            </span>
            <p className={tooMuch ? "field-error" : "help"}>{tooMuch ? `It can't be more than the ${gbp(paid)} paid.` : `Up to ${gbp(paid)}, the amount paid.`}</p>
          </div>
        )}
        <div className="field">
          <label htmlFor="cancel-note">Reason <span className="muted">(optional)</span></label>
          <input id="cancel-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer unwell, moved to next year" />
        </div>
        <p className="muted" style={{ fontSize: ".88rem" }}>The customer is emailed a cancellation confirmation{outcome === "credit" && valid ? ` showing the ${gbp(value)} credit` : ""}.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="btn btn-danger" type="button" disabled={!valid} onClick={go}>{outcome === "credit" && valid ? `Cancel and add ${gbp(value)} credit` : "Cancel booking"}</button>
          <button className="btn" type="button" onClick={onClose}>Keep the booking</button>
        </div>
      </div>
    </Dialog>
  );
}

/** On a cancelled booking: when, why, and what happened to the money. */
export function CancelledNote({ booking }: { booking: Booking }) {
  const db = useData();
  const x = booking.cancellation;
  if (booking.status !== "cancelled") return null;
  const name = customerOf(db, booking.customerId)?.fullName ?? "the customer";
  return (
    <p className="notice bad cancel-note">
      <b>Cancelled{x ? ` ${plainDay(x.at)}` : ""}.</b>{" "}
      {!x ? "" : x.outcome === "credit" ? `${gbp(x.credit)} was added to ${name}'s account credit.` : "No refund: the money paid was kept."}
      {x?.note ? ` Reason: ${x.note}` : ""}
    </p>
  );
}

/** On a live booking with a balance, when the customer has account credit to put towards it. */
export function ApplyCredit({ booking }: { booking: Booking }) {
  const db = useData();
  const credit = creditOf(db, booking.customerId);
  const owed = money(db, booking).balance;
  const most = Math.min(credit, owed);
  const [amount, setAmount] = useState(String(most));
  const [error, setError] = useState("");
  if (booking.status !== "confirmed" || credit <= 0 || owed <= 0) return null;
  const name = customerOf(db, booking.customerId)?.fullName ?? "This customer";
  return (
    <div className="notice credit-offer">
      <p><b>{name} has {gbp(credit)} account credit.</b> Put it towards the {gbp(owed)} still owing?</p>
      <div className="price-set">
        <span className="money-field"><span aria-hidden="true">£</span>
          <input className="input" inputMode="numeric" aria-label="Credit to apply" value={amount} onChange={(e) => { setAmount(e.target.value.replace(/\D/g, "")); setError(""); }} />
        </span>
        <button className="btn btn-sm btn-primary" type="button" disabled={!(Number(amount) >= 1 && Number(amount) <= most)}
          onClick={() => { try { applyCredit(booking.reference, Number(amount)); } catch (e) { setError((e as Error).message); } }}>Apply credit</button>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : <p className="help">Up to {gbp(most)}.</p>}
    </div>
  );
}
