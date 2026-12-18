"use client";

import Image from "next/image";
import { use, useState } from "react";
import { Printer } from "@/components/Icons";
import { SignaturePad } from "@/components/SignaturePad";
import { PageHead, useData } from "@/components/ui";
import { signAgreement, voidAgreement } from "@/lib/actions";
import { EXTRA_DRIVER_FEE, PET_DEPOSIT, customerOf, money, paperworkNote, rateText, vehicleOf } from "@/lib/derive";
import { gbp, longDay, plainDay, todayISO } from "@/lib/format";
import type { Booking, Customer } from "@/lib/types";

const EMAIL = "info@thecamperco.uk";
const PHONE = "0113 460 1048";

/* Wording follows the hire terms on the public website. Have the insurer check it before launch. */
const CONDITIONS = [
  "Drivers must be aged between 21 and 79 and have held a full driving licence for at least two years. Only drivers named on this agreement are insured.",
  "Collection is from 15:00 and return is by 11:00 on the dates shown. Late returns can affect the next hire and may incur an extra charge.",
  "The security deposit is taken on a card in the hirer's name at collection and returned after the van is checked back in, provided it is clean, undamaged and the toilet cassette is empty. Any deduction is explained in writing.",
  "Mileage is unlimited. The van must be returned with the same amount of fuel it left with.",
  "The hirer is responsible for parking fines, tolls, congestion charges and other penalties during the hire.",
  "Any damage, accident or fault must be reported to The Camper Co straight away. Do not attempt repairs or drive a damaged van if it isn't safe.",
  "All vans are strictly non-smoking, including e-cigarettes. Small pets travel only with the pet deposit paid.",
  "Travel abroad is allowed when agreed before collection, so the right insurance documents can be arranged.",
];

export function Agreement({ params }: { params: Promise<{ ref: string }> }) {
  const ref = decodeURIComponent(use(params).ref);
  const db = useData();
  const b = db.bookings.find((x) => x.reference === ref);
  if (!b) return <PageHead title="Booking not found" back={{ href: "/bookings", label: "All bookings" }} />;
  const c = customerOf(db, b.customerId)!;
  const v = vehicleOf(db, b.vanSlug)!;
  const a = b.agreement;
  const signed = a.status === "signed";
  const sig = a.signature;
  // Once signed on screen, the charges are shown as they stood at signing.
  const live = money(db, b);
  const m = a.snapshot ?? { ...live, pricePerNight: b.pricePerNight, rate: rateText(b.nightly, b.pricePerNight), address: [c.address1, c.address2, c.town, c.postcode].filter(Boolean).join(", ") };

  return (
    <>
      <div className="no-print">
        <PageHead
          back={{ href: `/bookings/${b.reference}`, label: "Back to booking" }}
          title="Hire agreement"
          intro={`${b.reference} · ${c.fullName} · ${v.name}`}
          tags={<span className={`tag ${signed ? "ok" : "warn"}`}>{signed ? (sig ? "Signed" : "Signed on paper") : "Not signed yet"}</span>}
          actions={<>
            <button className="btn" type="button" onClick={() => window.print()}><Printer /> Print / Save PDF</button>
            {!signed && <a className="btn btn-primary" href="#sign">Sign now</a>}
          </>}
        />
        {sig ? (
          <div className="notice ok agree-status" role="status">
            {sig.staffName === "Signed online"
              ? <p><b>Signed online by {sig.hirerName}</b> on {localDay(sig.signedAt, true)} at {time(sig.signedAt)}, when they confirmed and paid for an extension. It&apos;s saved to booking {b.reference}{b.agreementHistory?.length ? ` and replaces the earlier ${b.agreementHistory.length === 1 ? "agreement" : `${b.agreementHistory.length} agreements`}, which ${b.agreementHistory.length === 1 ? "is" : "are"} kept on record` : ""}.</p>
              : <p><b>Signed by {sig.hirerName}</b> on {localDay(sig.signedAt, true)} at {time(sig.signedAt)}, with {sig.staffName} for The Camper Co. It&apos;s saved to booking {b.reference}.</p>}
            <p>{sig.staffName === "Signed online" ? ((b.emails ?? []).some((e) => e.kind === "extension" && e.status === "sent") ? `It was emailed to ${c.email}.` : `It will be emailed to ${c.email} once the backend is connected.`) : paperworkNote(b, "collection", c.email)}</p>
            {sig.staffName !== "Signed online" && <button className="link-btn" type="button" onClick={() => { if (confirm("Cancel this signature? The hirer will need to sign again.")) voidAgreement(b.reference); }}>Cancel signature and sign again</button>}
          </div>
        ) : signed ? (
          <div className="notice ok agree-status">
            <p>Marked as signed on paper{a.signedAt ? ` on ${plainDay(a.signedAt)}` : ""}, so there&apos;s no digital signature to show.</p>
            <button className="btn btn-sm" type="button" onClick={() => voidAgreement(b.reference)}>Sign on the pad instead</button>
          </div>
        ) : (
          <p className="notice agree-status">Go through the agreement with {c.fullName}, then they sign on the pad at the bottom. {paperworkNote(b, "collection", c.email)}</p>
        )}
      </div>

      <article className="paper sticker">
        <div className="paper-head">
          <Image src="/logo.webp" alt="The Camper Co" width={150} height={40} />
          <p>Campervan &amp; motorhome hire · Leeds, West Yorkshire<br />{PHONE} · {EMAIL}</p>
        </div>
        <div className="paper-title">
          <h1>Hire agreement</h1>
          <p><b>{b.reference}</b><br /><span className="muted">{sig ? `Signed ${localDay(sig.signedAt, true)}` : `Prepared ${longDay(a.generatedAt || todayISO())}`}</span></p>
        </div>
        <div className="parties">
          <div><h3>Owner</h3><p><b>The Camper Co</b><br />Leeds depot, West Yorkshire<br />Exact address issued with the booking confirmation.</p></div>
          <div><h3>Hirer</h3><p><b>{c.fullName}</b><br />{m.address}<br />{c.phone} · {c.email}</p></div>
        </div>

        <h2>Vehicle and hire period</h2>
        <dl className="dl">
          <dt>Vehicle</dt><dd>{v.name} · {v.category} · sleeps {v.berths} · {v.transmission}</dd>
          <dt>Registration</dt><dd>{v.registration}</dd>
          <dt>Collection</dt><dd>{longDay(b.from)} from 15:00</dd>
          <dt>Return</dt><dd>{longDay(b.to)} by 11:00</dd>
          <dt>Mileage and fuel out</dt><dd>{b.damage.collection ? `${Number(b.damage.collection.mileage).toLocaleString("en-GB")} mi · fuel ${b.damage.collection.fuel.replace("_", " ")}` : "Recorded on the damage sheet at collection"}</dd>
        </dl>

        <h2>Charges</h2>
        <div className="table-wrap">
          <table className="t t-keep">
            <thead><tr><th>Description</th><th>Rate</th><th className="r">Qty</th><th className="r">Amount</th></tr></thead>
            <tbody>
              <tr><td>Hire charge, {v.name}</td><td>{m.rate ?? `${gbp(m.pricePerNight)}/night`}</td><td className="r">{m.nights}</td><td className="r">{gbp(m.hire)}</td></tr>
              {m.extras > 0 && <tr><td>Extra driver</td><td>Per hire</td><td className="r">1</td><td className="r">{gbp(EXTRA_DRIVER_FEE)}</td></tr>}
              <tr><td>Insurance, breakdown cover and unlimited mileage</td><td>Included</td><td className="r">—</td><td className="r">{gbp(0)}</td></tr>
              <tr><td>Hire total</td><td /><td /><td className="r"><b>{gbp(m.total)}</b></td></tr>
              <tr><td>Paid {sig ? "when signed" : "to date"}</td><td /><td /><td className="r">{gbp(-m.paid)}</td></tr>
              <tr><td><b>Balance due before collection</b></td><td /><td /><td className="r"><b>{gbp(m.balance)}</b></td></tr>
              <tr><td>Security deposit (refundable){b.pet ? `, including ${gbp(PET_DEPOSIT)} pet deposit` : ""}</td><td>Taken at collection</td><td className="r">—</td><td className="r">{gbp(m.deposit)}</td></tr>
            </tbody>
          </table>
        </div>

        <h2>Hire conditions</h2>
        <ol className="terms-list">{CONDITIONS.map((t) => <li key={t}>{t}</li>)}</ol>

        <h2>Damage declaration</h2>
        <p>I confirm that I have inspected the vehicle with a member of The Camper Co team, that its condition is as recorded on the walk-around damage sheet, and that I am responsible for any new damage during the hire. I have read and accept the hire conditions above.</p>

        {sig ? (
          <div className="sign">
            {/* A data URL drawn on screen, so next/image has nothing to optimise. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <div><img className="sig-img" src={sig.image} alt={`Signature of ${sig.hirerName}`} /><p>Hirer: {sig.hirerName} · {localDay(sig.signedAt)} at {time(sig.signedAt)}</p></div>
            <div><p className="sig-staff">{sig.staffName}</p><p>For The Camper Co · {localDay(sig.signedAt)}</p></div>
          </div>
        ) : signed ? (
          <div className="sign">
            <div><span className="line" /><p>Hirer: {c.fullName} · Date {a.signedAt ? plainDay(a.signedAt) : ""}</p></div>
            <div><span className="line" /><p>For The Camper Co · Name and date</p></div>
          </div>
        ) : <>
          <div className="sign print-only">
            <div><span className="line" /><p>Hirer: {c.fullName} · Date</p></div>
            <div><span className="line" /><p>For The Camper Co · Name and date</p></div>
          </div>
          <SignOnPaper booking={b} customer={c} />
        </>}
        <p className="paper-foot">The Camper Co · Leeds · {PHONE} · {EMAIL} · {b.reference}</p>
      </article>
    </>
  );
}

const STAFF_KEY = "ccadmin:staffName";
/* A signature carries a full timestamp, so show it in the local time it was signed, not as a UTC day. */
const time = (iso: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const localDay = (iso: string, long = false) =>
  new Intl.DateTimeFormat("en-GB", long ? { weekday: "long", day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

/** The signing pad sits on the agreement, on the hirer's line. The hirer ticks, signs and presses Done;
    the signature is then saved to the booking and shows on the agreement. */
function SignOnPaper({ booking, customer }: { booking: Booking; customer: Customer }) {
  const [accepted, setAccepted] = useState(false);
  const [staffName, setStaffName] = useState(() => localStorage.getItem(STAFF_KEY) ?? "");
  const [image, setImage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  /** Fixing a field clears its message straight away. */
  const fixed = (k: string) => setErrors((e) => { const { [k]: _gone, ...rest } = e; void _gone; return rest; });

  function done() {
    const e: Record<string, string> = {};
    if (!accepted) e.accepted = "The hirer needs to tick to accept the conditions.";
    if (!image) e.signature = "The hirer needs to sign on the pad.";
    if (!staffName.trim()) e.staffName = "Add your name for The Camper Co.";
    setErrors(e);
    if (Object.keys(e).length) return;
    localStorage.setItem(STAFF_KEY, staffName.trim());
    signAgreement(booking.reference, { hirerName: customer.fullName, image: image!, staffName });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <section id="sign" className="sign-live no-print" aria-label="Sign the agreement">
      <label className={"check" + (errors.accepted ? " has-error" : "")}>
        <input type="checkbox" checked={accepted} onChange={(e) => { setAccepted(e.target.checked); fixed("accepted"); }} />
        <span>I, {customer.fullName}, have read and accept the hire conditions and the damage declaration above.</span>
      </label>
      <div className="sign">
        <div className={errors.signature ? "has-error" : undefined}>
          <SignaturePad id="signature" label={`Signing pad for ${customer.fullName}`} onChange={(img) => { setImage(img); if (img) fixed("signature"); }} />
          <p>Hirer: {customer.fullName} · {plainDay(todayISO())}</p>
        </div>
        <div className={errors.staffName ? "has-error" : undefined}>
          <input id="staffName" className="input sig-name" aria-label="Signed for The Camper Co by" placeholder="Your name" autoComplete="name" value={staffName} onChange={(e) => { setStaffName(e.target.value); fixed("staffName"); }} />
          <p>For The Camper Co · {plainDay(todayISO())}</p>
        </div>
      </div>
      {Object.keys(errors).length > 0 && <ul className="form-error" role="alert">{Object.values(errors).map((m) => <li key={m}>{m}</li>)}</ul>}
      <div className="form-actions">
        <button className="btn btn-primary" type="button" onClick={done}>Done, save signature</button>
        <span className="muted">Saved to {booking.reference} straight away.</span>
      </div>
    </section>
  );
}
