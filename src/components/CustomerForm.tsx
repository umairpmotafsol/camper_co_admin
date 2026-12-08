"use client";

import { useState } from "react";
import type { Customer } from "@/lib/types";
import { Field } from "./ui";

export type CustomerDetails = Omit<Customer, "id" | "createdAt" | "notes">;
export const EMPTY_CUSTOMER: CustomerDetails = { fullName: "", email: "", phone: "", address1: "", address2: "", town: "", postcode: "" };

/** Name, contact and address, with the checks the public booking form uses. */
export function CustomerForm({ initial, submitLabel, onSubmit, onCancel }: { initial: CustomerDetails; submitLabel: string; onSubmit: (c: CustomerDetails) => void; onCancel?: () => void }) {
  const [c, setC] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (k: keyof CustomerDetails) => (e: React.ChangeEvent<HTMLInputElement>) => setC({ ...c, [k]: k === "postcode" ? e.target.value.toUpperCase() : e.target.value });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!c.fullName.trim()) found.fullName = "Enter the customer's full name.";
    if (!/^\S+@\S+\.\S+$/.test(c.email.trim())) found.email = "Enter an email address like name@example.com.";
    if (!c.phone.trim()) found.phone = "Enter a phone number.";
    setErrors(found);
    if (!Object.keys(found).length) onSubmit(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, v.trim()])) as CustomerDetails);
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div className="form-grid">
        <Field id="fullName" label="Full name" error={errors.fullName} className="wide"><input id="fullName" className="input" autoComplete="off" value={c.fullName} onChange={set("fullName")} /></Field>
        <Field id="email" label="Email" error={errors.email}><input id="email" className="input" type="email" value={c.email} onChange={set("email")} /></Field>
        <Field id="phone" label="Phone" error={errors.phone}><input id="phone" className="input" type="tel" value={c.phone} onChange={set("phone")} /></Field>
        <Field id="address1" label="Address line 1"><input id="address1" className="input" value={c.address1} onChange={set("address1")} /></Field>
        <Field id="address2" label="Address line 2"><input id="address2" className="input" value={c.address2} onChange={set("address2")} /></Field>
        <Field id="town" label="Town or city"><input id="town" className="input" value={c.town} onChange={set("town")} /></Field>
        <Field id="postcode" label="Postcode"><input id="postcode" className="input" value={c.postcode} onChange={set("postcode")} /></Field>
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit">{submitLabel}</button>
        {onCancel && <button className="btn" type="button" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
