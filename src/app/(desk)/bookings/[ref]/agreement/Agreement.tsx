"use client";

import Image from "next/image";
import { use } from "react";
import { Printer } from "@/components/Icons";
import { PageHead, useData } from "@/components/ui";
import { setAgreement } from "@/lib/actions";
import { EXTRA_DRIVER_FEE, PET_DEPOSIT, customerOf, money, vehicleOf } from "@/lib/derive";
import { gbp, longDay, plainDay } from "@/lib/format";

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
  const m = money(db, b);
  const a = b.agreement;
  const statusLabel = { none: "Not generated", draft: "Draft", sent: "Sent to customer", signed: "Signed" }[a.status];

  return (
    <>
      <div className="no-print">
        <PageHead
          back={{ href: `/bookings/${b.reference}`, label: "Back to booking" }}
          title="Hire agreement"
          intro={`${b.reference} · ${c.fullName} · ${v.name}`}
          tags={<span className={`tag ${a.status === "signed" ? "ok" : a.status === "none" ? "muted" : "warn"}`}>{statusLabel}</span>}
          actions={a.status === "none" ? (
            <button className="btn btn-primary" type="button" onClick={() => setAgreement(b.reference, "generate")}>Generate agreement</button>
          ) : <>
            {a.status !== "signed" && <button className="btn" type="button" onClick={() => setAgreement(b.reference, "send")}>{a.status === "sent" ? "Mark as sent again" : "Mark as sent to customer"}</button>}
            <button className="btn" type="button" onClick={() => window.print()}><Printer /> Print / Save PDF</button>
            {a.status !== "signed" && <button className="btn btn-primary" type="button" onClick={() => setAgreement(b.reference, "sign")}>Mark as signed</button>}
          </>}
        />
        {a.status === "none" && <p className="notice" style={{ marginBottom: 20 }}>This is a preview. Generate the agreement to print it or send it to {c.fullName}.</p>}
      </div>

      <article className="paper sticker">
        <div className="paper-head">
          <Image src="/logo.webp" alt="The Camper Co" width={150} height={40} />
          <p>Campervan &amp; motorhome hire · Leeds, West Yorkshire<br />{PHONE} · {EMAIL}</p>
        </div>
        <div className="paper-title">
          <h1>Hire agreement</h1>
          <p><b>{b.reference}</b><br /><span className="muted">{a.generatedAt ? `Generated ${longDay(a.generatedAt)}` : "Not generated yet"}</span></p>
        </div>
        <div className="parties">
          <div><h3>Owner</h3><p><b>The Camper Co</b><br />Leeds depot, West Yorkshire<br />Exact address issued with the booking confirmation.</p></div>
          <div><h3>Hirer</h3><p><b>{c.fullName}</b><br />{[c.address1, c.address2, c.town, c.postcode].filter(Boolean).join(", ")}<br />{c.phone} · {c.email}</p></div>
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
          <table className="t">
            <thead><tr><th>Description</th><th>Rate</th><th className="r">Qty</th><th className="r">Amount</th></tr></thead>
            <tbody>
              <tr><td>Hire charge, {v.name}</td><td>{gbp(b.pricePerNight)}/night</td><td className="r">{m.nights}</td><td className="r">{gbp(m.hire)}</td></tr>
              {b.extraDriver && <tr><td>Extra driver</td><td>Per hire</td><td className="r">1</td><td className="r">{gbp(EXTRA_DRIVER_FEE)}</td></tr>}
              <tr><td>Insurance, breakdown cover and unlimited mileage</td><td>Included</td><td className="r">—</td><td className="r">{gbp(0)}</td></tr>
              <tr><td>Hire total</td><td /><td /><td className="r"><b>{gbp(m.total)}</b></td></tr>
              <tr><td>Paid to date</td><td /><td /><td className="r">{gbp(-m.paid)}</td></tr>
              <tr><td><b>Balance due before collection</b></td><td /><td /><td className="r"><b>{gbp(m.balance)}</b></td></tr>
              <tr><td>Security deposit (refundable){b.pet ? `, including ${gbp(PET_DEPOSIT)} pet deposit` : ""}</td><td>Taken at collection</td><td className="r">—</td><td className="r">{gbp(m.deposit)}</td></tr>
            </tbody>
          </table>
        </div>

        <h2>Hire conditions</h2>
        <ol className="terms-list">{CONDITIONS.map((t) => <li key={t}>{t}</li>)}</ol>

        <h2>Damage declaration</h2>
        <p>I confirm that I have inspected the vehicle with a member of The Camper Co team, that its condition is as recorded on the walk-around damage sheet, and that I am responsible for any new damage during the hire. I have read and accept the hire conditions above.</p>
        <div className="sign">
          <div><span className="line" /><p>Hirer: {c.fullName} · Date {a.signedAt ? plainDay(a.signedAt) : ""}</p></div>
          <div><span className="line" /><p>For The Camper Co · Name and date</p></div>
        </div>
        <p className="paper-foot">The Camper Co · Leeds · {PHONE} · {EMAIL} · {b.reference}</p>
      </article>
    </>
  );
}
