"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Field, PageHead, useData } from "@/components/ui";
import { createBooking } from "@/lib/actions";
import { EXTRA_DRIVER_FEE, PET_DEPOSIT, clashes, creditOf, priceStay, rateText } from "@/lib/derive";
import { gbp, nightsBetween, plural, todayISO } from "@/lib/format";
import type { Customer } from "@/lib/types";

type Details = Omit<Customer, "id" | "createdAt" | "notes">;
const EMPTY: Details = { fullName: "", email: "", phone: "", address1: "", address2: "", town: "", postcode: "" };

/** A booking taken over the phone or at the depot. It's confirmed as soon as it's saved. */
export function NewBooking() {
  const db = useData();
  const router = useRouter();
  const params = useSearchParams();
  const [customerId, setCustomerId] = useState(params.get("customer") ?? "");
  const [details, setDetails] = useState<Details>(EMPTY);
  const [vanSlug, setVanSlug] = useState(params.get("van") ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [people, setPeople] = useState(2);
  const [extraDriver, setExtraDriver] = useState(false);
  const [pet, setPet] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [useCredit, setUseCredit] = useState(false);
  const [creditAmount, setCreditAmount] = useState("");

  const van = db.vehicles.find((v) => v.slug === vanSlug);
  const nights = from && to ? nightsBetween(from, to) : 0;
  const stay = van && nights > 0 ? priceStay(van, from, to) : null;
  const total = stay ? stay.hire + (extraDriver ? EXTRA_DRIVER_FEE : 0) : 0;
  const customers = [...db.customers].sort((a, b) => a.fullName.localeCompare(b.fullName));
  const credit = customerId ? creditOf(db, customerId) : 0;
  const creditMax = Math.min(credit, total || credit);
  // Until they type an amount, offer as much credit as covers the hire.
  const creditUse = useCredit && credit > 0 ? Math.min(creditAmount === "" ? creditMax : Number(creditAmount), creditMax) : 0;
  const who = customers.find((x) => x.id === customerId);
  const set = (k: keyof Details) => (e: React.ChangeEvent<HTMLInputElement>) => setDetails({ ...details, [k]: e.target.value });

  function save(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!customerId) {
      if (!details.fullName.trim()) found.fullName = "Enter the customer's name.";
      if (!/^\S+@\S+\.\S+$/.test(details.email.trim())) found.email = "Enter an email address.";
      if (!details.phone.trim()) found.phone = "Enter a phone number.";
    }
    if (!van) found.van = "Choose a vehicle.";
    if (!from) found.from = "Choose a pick-up date.";
    else if (from < todayISO()) found.from = "Pick-up can't be in the past.";
    if (!to || nights < 1) found.to = "Return must be after pick-up.";
    if (van && people > van.berths) found.people = `${van.name} sleeps ${van.berths}.`;
    if (van && from && nights > 0 && clashes(db, van.slug, from, to)) found.to = `${van.name} is booked or blocked on some of those nights. Check Availability.`;
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      const ref = createBooking({ customerId: customerId || null, customer: details, vanSlug, from, to, people, extraDriver, pet, credit: creditUse });
      router.push(`/bookings/${ref}`);
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Couldn't save the booking." });
    }
  }

  return (
    <>
      <PageHead title="New booking" intro="For bookings taken by phone or at the depot. It's confirmed as soon as you save it." back={{ href: "/bookings", label: "All bookings" }} />
      <form className="cols" onSubmit={save} noValidate>
        <div className="stack">
          <section className="panel sticker form" aria-labelledby="cust-title">
            <h2 id="cust-title">Customer</h2>
            <Field id="customer" label="Existing customer">
              <select id="customer" className="select" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">New customer</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.fullName} · {c.email}</option>)}
              </select>
            </Field>
            {!customerId && (
              <div className="form-grid">
                <Field id="fullName" label="Full name" error={errors.fullName} className="wide"><input id="fullName" className="input" value={details.fullName} onChange={set("fullName")} /></Field>
                <Field id="email" label="Email" error={errors.email}><input id="email" className="input" type="email" value={details.email} onChange={set("email")} /></Field>
                <Field id="phone" label="Phone" error={errors.phone}><input id="phone" className="input" type="tel" value={details.phone} onChange={set("phone")} /></Field>
                <Field id="address1" label="Address line 1"><input id="address1" className="input" value={details.address1} onChange={set("address1")} /></Field>
                <Field id="address2" label="Address line 2"><input id="address2" className="input" value={details.address2} onChange={set("address2")} /></Field>
                <Field id="town" label="Town or city"><input id="town" className="input" value={details.town} onChange={set("town")} /></Field>
                <Field id="postcode" label="Postcode"><input id="postcode" className="input" value={details.postcode} onChange={(e) => setDetails({ ...details, postcode: e.target.value.toUpperCase() })} /></Field>
              </div>
            )}
          </section>

          <section className="panel sticker form" aria-labelledby="hire-title">
            <h2 id="hire-title">Hire</h2>
            <div className="form-grid">
              <Field id="van" label="Vehicle" error={errors.van} className="wide">
                <select id="van" className="select" value={vanSlug} onChange={(e) => setVanSlug(e.target.value)}>
                  <option value="">Choose a vehicle</option>
                  {db.vehicles.map((v) => <option key={v.slug} value={v.slug}>{v.name} · {v.category}, sleeps {v.berths} · {gbp(v.pricePerNight)} a night standard</option>)}
                </select>
              </Field>
              <Field id="from" label="Pick-up (from 15:00)" error={errors.from}><input id="from" className="input" type="date" min={todayISO()} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
              <Field id="to" label="Return (by 11:00)" error={errors.to}><input id="to" className="input" type="date" min={from || todayISO()} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
              <Field id="people" label="Travelling" error={errors.people}>
                <select id="people" className="select" value={people} onChange={(e) => setPeople(+e.target.value)}>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{plural(n, "person", "people")}</option>)}
                </select>
              </Field>
              <div className="field">
                <span className="label">Extras</span>
                <label className="check"><input type="checkbox" checked={extraDriver} onChange={(e) => setExtraDriver(e.target.checked)} /> Extra driver ({gbp(EXTRA_DRIVER_FEE)})</label>
                <label className="check"><input type="checkbox" checked={pet} onChange={(e) => setPet(e.target.checked)} /> Small pet ({gbp(PET_DEPOSIT)} deposit)</label>
              </div>
            </div>
          </section>
        </div>

        <aside className="panel sticker form" aria-labelledby="sum-title">
          <h2 id="sum-title">Summary</h2>
          <dl className="dl">
            <dt>Vehicle</dt><dd>{van?.name ?? "—"}</dd>
            <dt>Nights</dt><dd>{nights > 0 ? <>{nights}{stay && <span className="sub">{rateText(stay.perNight, van!.pricePerNight)}</span>}</> : "—"}</dd>
            <dt>Hire total</dt><dd><b>{total ? gbp(total) : "—"}</b></dd>
            <dt>Deposit</dt><dd>{van ? gbp(van.deposit + (pet ? PET_DEPOSIT : 0)) : "—"}</dd>
            {creditUse > 0 && <><dt>Credit applied</dt><dd>−{gbp(creditUse)}</dd><dt>Left to pay</dt><dd><b>{gbp(Math.max(0, total - creditUse))}</b></dd></>}
          </dl>
          {credit > 0 && (
            <div className="notice credit-offer" role="status">
              <p><b>{who?.fullName.split(" ")[0] ?? "This customer"} has {gbp(credit)} credit.</b> Would you like to apply it to this booking?</p>
              <label className="check"><input type="checkbox" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} /> Apply credit</label>
              {useCredit && (
                <span className="money-field"><span aria-hidden="true">£</span>
                  <input className="input" inputMode="numeric" aria-label="Credit to apply" placeholder={String(creditMax)} value={creditAmount} onChange={(e) => setCreditAmount(e.target.value.replace(/\D/g, ""))} />
                </span>
              )}
              {useCredit && <p className="help">Up to {gbp(creditMax)}{total ? ", the hire total or the credit, whichever is less" : ""}. The rest stays on their account.</p>}
            </div>
          )}
          {errors.form && <p className="form-error" role="alert">{errors.form}</p>}
          <button className="btn btn-primary" type="submit">Save booking</button>
        </aside>
      </form>
    </>
  );
}
