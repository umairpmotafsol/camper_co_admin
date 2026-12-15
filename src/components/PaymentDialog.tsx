"use client";

import { useState } from "react";
import { markPaymentReceived, recordPayment } from "@/lib/actions";
import { customerOf, money } from "@/lib/derive";
import { gbp, todayISO } from "@/lib/format";
import { payLink } from "@/lib/site";
import type { PaymentKind, PaymentMethod } from "@/lib/types";
import { Dialog, Field, useData } from "./ui";

const METHODS: PaymentMethod[] = ["Card", "Bank transfer", "Cash"];

/** Record money received against a booking. Without a reference, the booking is chosen here. */
export function RecordPaymentDialog({ open, onClose, reference }: { open: boolean; onClose: () => void; reference?: string }) {
  const db = useData();
  const [ref, setRef] = useState(reference ?? "");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("Card");
  const [kind, setKind] = useState<PaymentKind>("Part payment");
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string | null>(null);
  const booking = db.bookings.find((b) => b.reference === (reference ?? ref));
  const balance = booking ? money(db, booking).balance : 0;
  const open_ = db.bookings.filter((b) => b.status === "confirmed" && money(db, b).balance > 0);

  function save(e: React.FormEvent) {
    e.preventDefault();
    const n = Math.round(Number(amount));
    if (!booking) return setError("Choose a booking.");
    if (!n || n < 1) return setError("Enter the amount received, in pounds.");
    recordPayment({ reference: booking.reference, amount: n, method, kind, date });
    setAmount(""); setError(null); onClose();
  }

  return (
    <Dialog open={open} onClose={onClose} title="Record payment">
      <form className="form" onSubmit={save} noValidate>
        {!reference && (
          <Field id="pay-ref" label="Booking">
            <select id="pay-ref" className="select" value={ref} onChange={(e) => setRef(e.target.value)}>
              <option value="">Choose a booking with a balance</option>
              {open_.map((b) => <option key={b.reference} value={b.reference}>{b.reference} · {customerOf(db, b.customerId)?.fullName} · {gbp(money(db, b).balance)} due</option>)}
            </select>
          </Field>
        )}
        {booking && <p className="muted">Balance on {booking.reference}: <b>{gbp(balance)}</b></p>}
        <p className="muted">For money taken by bank transfer, cash or the card machine. Online card payments made through the website&apos;s payment link are recorded automatically.</p>
        <div className="form-grid">
          <Field id="pay-amount" label="Amount (£)">
            <input id="pay-amount" className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder={balance ? String(balance) : ""} />
          </Field>
          <Field id="pay-method" label="Method">
            <select id="pay-method" className="select" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
              {METHODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </Field>
          <Field id="pay-kind" label="Description">
            <select id="pay-kind" className="select" value={kind} onChange={(e) => setKind(e.target.value as PaymentKind)}>
              <option>Part payment</option><option>Balance</option><option>Hire charge</option>
            </select>
          </Field>
          <Field id="pay-date" label="Date received">
            <input id="pay-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="form-actions">
          <button className="btn btn-primary" type="submit">Save payment</button>
          <button className="btn" type="button" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}

/** Turn a pending (requested) payment into a received one. */
export function MarkReceived({ id }: { id: string }) {
  const [method, setMethod] = useState<PaymentMethod>("Card");
  return (
    <span className="form-actions">
      <select className="select" style={{ minHeight: 32, width: "auto", padding: "0 .5rem" }} aria-label="Method" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
        {METHODS.map((m) => <option key={m}>{m}</option>)}
      </select>
      <button className="btn btn-sm" type="button" onClick={() => markPaymentReceived(id, method)}>Mark received</button>
    </span>
  );
}

/** Copies the website link where the customer pays this booking's balance by card, in full or in parts. */
export function CopyPayLink({ reference, className = "btn btn-sm" }: { reference: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(payLink(reference));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      prompt("Copy the payment link:", payLink(reference));
    }
  }
  return <button className={className} type="button" onClick={copy} aria-live="polite">{copied ? "Link copied" : "Copy payment link"}</button>;
}
