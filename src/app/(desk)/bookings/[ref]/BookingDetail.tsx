"use client";

import Link from "next/link";
import { use, useState } from "react";
import { Check } from "@/components/Icons";
import { CopyPayLink, MarkReceived, RecordPaymentDialog } from "@/components/PaymentDialog";
import { ApplyCredit, CancelDialog, CancelledNote } from "@/components/CancelDialog";
import { ExtendDialog, ExtensionStatus } from "@/components/ExtendDialog";
import { Figs, PageHead, ReadyTag, Reg, StageTag, useData } from "@/components/ui";
import { recordLicenceCheck, requestBalance, requestDocuments, restoreBooking, saveBookingNotes, setDeposit } from "@/lib/actions";
import { DOC_LABEL, REQUIRED_DOCS, checklist, customerOf, docOf, methodLabel, money, pendingExtension, rateText, readiness, stage, vehicleOf, refundPending } from "@/lib/derive";
import { dayYear, gbp, longDay, miles, plainDay, plural } from "@/lib/format";
import type { DocumentKind } from "@/lib/types";

export function BookingDetail({ params }: { params: Promise<{ ref: string }> }) {
  const ref = decodeURIComponent(use(params).ref);
  const db = useData();
  const b = db.bookings.find((x) => x.reference === ref);
  const [paying, setPaying] = useState(false);
  const [extending, setExtending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [endorsements, setEndorsements] = useState("0");
  const [checkingLicence, setCheckingLicence] = useState(false);
  const [notes, setNotes] = useState<string | null>(null);
  const [savedNotes, setSavedNotes] = useState(false);

  if (!b) {
    return <PageHead title="Booking not found" intro={`There's no booking with the reference ${ref}.`} back={{ href: "/bookings", label: "All bookings" }} />;
  }

  const c = customerOf(db, b.customerId);
  const v = vehicleOf(db, b.vanSlug);
  const m = money(db, b);
  const s = stage(b);
  const items = checklist(db, b);
  const todo = items.filter((i) => !i.done).length;
  const payments = db.payments.filter((p) => p.reference === b.reference).sort((x, y) => x.date.localeCompare(y.date));
  const missing = REQUIRED_DOCS.filter((k) => !docOf(db, b.customerId, k));
  const requested = db.documentRequests.filter((r) => r.customerId === b.customerId && missing.includes(r.kind));
  const live = s === "upcoming" || s === "on_hire";

  const action: Record<string, React.ReactNode> = {
    docs: missing.length
      ? <button className="btn btn-sm" type="button" onClick={() => requestDocuments(b.customerId, missing)}>{requested.length ? "Request again" : "Request"}</button>
      : <Link className="btn btn-sm" href={`/documents?customer=${b.customerId}`}>{items[0].done ? "View" : "Review"}</Link>,
    licence: b.licenceCheck ? null : <button className="btn btn-sm" type="button" onClick={() => setCheckingLicence(true)}>Record check</button>,
    payment: m.balance > 0 ? (
      <span className="form-actions">
        {m.requested < m.balance && <button className="btn btn-sm" type="button" onClick={() => requestBalance(b.reference)}>Request</button>}
        <CopyPayLink reference={b.reference} />
        <button className="btn btn-sm btn-primary" type="button" onClick={() => setPaying(true)}>Record</button>
      </span>
    ) : null,
    agreement: <Link className="btn btn-sm" href={`/bookings/${b.reference}/agreement`}>{b.agreement.status === "signed" ? "Open" : "Sign"}</Link>,
    damage: <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>{b.damage.collection ? "Open" : "Start"}</Link>,
  };

  return (
    <>
      <PageHead
        back={{ href: "/bookings", label: "All bookings" }}
        title={b.reference}
        intro={`${c?.fullName} · ${v?.name} · ${plural(m.nights, "night")}${b.source === "website" ? " · booked on the website" : ""}`}
        tags={<><StageTag stage={s} />{refundPending(b) && <span className="tag warn">Refund pending</span>}{s === "upcoming" && <ReadyTag value={readiness(db, b)} />}{s === "upcoming" && <span className="tag muted">{todo ? `${plural(todo, "thing")} to sort` : "All paperwork done"}</span>}</>}
        actions={
          b.status === "cancelled" ? (
            <button className="btn" type="button" onClick={() => { try { restoreBooking(b.reference); } catch (e) { alert((e as Error).message); } }}>Restore booking</button>
          ) : <>
            <Link className="btn" href={`/bookings/${b.reference}/agreement`}>Hire agreement</Link>
            <Link className="btn" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
            {s !== "upcoming" && <Link className="btn" href={`/bookings/${b.reference}/damage?sheet=in`}>In sheet</Link>}
            {(s === "on_hire" || s === "returned") && <Link className={`btn${refundPending(b) ? " btn-primary" : ""}`} href={`/bookings/${b.reference}/report`}>{refundPending(b) ? "Compare & refund" : "Damage report"}</Link>}
            {(s === "upcoming" || s === "on_hire") && !pendingExtension(b) && <button className="btn btn-primary" type="button" onClick={() => setExtending(true)}>Extend hire</button>}
            {s === "upcoming" && <button className="btn btn-danger" type="button" onClick={() => setCancelling(true)}>Cancel booking</button>}
          </>
        }
      />

      <CancelledNote booking={b} />
      <ExtensionStatus booking={b} />
      {cancelling && <CancelDialog booking={b} open={cancelling} onClose={() => setCancelling(false)} />}
      {extending && <ExtendDialog booking={b} open={extending} onClose={() => setExtending(false)} />}

      <Figs items={[
        { label: "Collection", value: plainDay(b.from), note: "15:00 · Leeds depot" },
        { label: "Return", value: plainDay(b.to), note: "11:00 · Leeds depot" },
        { label: "Hire total", value: gbp(m.total), note: `${plural(m.nights, "night")} at ${rateText(b.nightly, b.pricePerNight)}${b.extraDriver ? " + extra driver" : ""}` },
        { label: "Balance", value: gbp(m.balance), note: m.balance ? `${gbp(m.paid)} paid so far` : "Paid in full" },
      ]} />

      <div className="cols">
        <div className="stack">
          {b.status !== "cancelled" && (
            <section className="panel sticker" aria-labelledby="checks-title">
              <div className="panel-head"><h2 id="checks-title">Before collection</h2><p>{todo ? `${plural(todo, "thing")} left` : "Everything's done"}</p></div>
              <ul className="checks">
                {items.map((i) => (
                  <li key={i.key}>
                    <span className={"tick" + (i.done ? " done" : "")} aria-label={i.done ? "Done" : "To do"}>{i.done && <Check size={14} />}</span>
                    <span>
                      <b>{i.label}</b>
                      <span className="sub">
                        {i.detail}
                        {i.key === "docs" && requested.length > 0 && ` · requested ${plainDay(requested[0].requestedAt)}`}
                      </span>
                    </span>
                    {action[i.key]}
                    {i.key === "licence" && checkingLicence && !b.licenceCheck && (
                      <form className="inline-form" onSubmit={(e) => { e.preventDefault(); recordLicenceCheck(b.reference, Math.max(0, Number(endorsements) || 0)); setCheckingLicence(false); }}>
                        <div className="field">
                          <label htmlFor="pts">Endorsement points on the DVLA record</label>
                          <input id="pts" className="input" style={{ width: 120 }} inputMode="numeric" value={endorsements} onChange={(e) => setEndorsements(e.target.value.replace(/\D/g, ""))} />
                        </div>
                        <button className="btn btn-sm btn-primary" type="submit">Save check</button>
                        <button className="btn btn-sm" type="button" onClick={() => setCheckingLicence(false)}>Cancel</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel sticker" aria-labelledby="pay-title">
            <div className="panel-head">
              <h2 id="pay-title">Payment history</h2>
              <p>{plural(m.nights, "night")} · {rateText(b.nightly, b.pricePerNight)}</p>
            </div>
            <ApplyCredit booking={b} />
            <div className="table-wrap">
              <table className="t">
                <thead><tr><th>Date</th><th>Description</th><th>Method</th><th className="r">Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {payments.length ? payments.map((p) => (
                    <tr key={p.id}>
                      <td>{dayYear(p.date)}</td>
                      <td>{p.kind}</td>
                      <td>{methodLabel(p)}</td>
                      <td className="r">{p.kind === "Deposit refund" ? gbp(-p.amount) : gbp(p.amount)}</td>
                      <td>{p.status === "received" ? <span className="tag ok">Received</span> : <span className="form-actions"><span className="tag warn">Requested</span><MarkReceived id={p.id} /></span>}</td>
                    </tr>
                  )) : <tr className="empty-row"><td colSpan={5}>No payments yet.</td></tr>}
                </tbody>
              </table>
            </div>
            <dl className="dl" style={{ marginTop: 14 }}>
              <dt>Hire total</dt><dd>{gbp(m.total)}</dd>
              <dt>Paid</dt><dd>{gbp(m.paid)}</dd>
              <dt>Balance</dt><dd><b>{gbp(m.balance)}</b></dd>
              <dt>Security deposit</dt>
              <dd>
                {gbp(m.deposit)}{b.pet ? " (includes pet deposit)" : ""} · {{ not_taken: "taken at collection", held: "held", refunded: "refunded", settled: "settled after the return check" }[b.depositStatus]}
                {live && b.depositStatus === "not_taken" && <> <button className="link-btn" type="button" onClick={() => setDeposit(b.reference, "held")}>Mark as taken</button></>}
                {b.depositStatus === "held" && s === "returned" && <> <Link className="link-btn" href={`/bookings/${b.reference}/report`}>Settle it in the damage report</Link></>}
                {b.depositStatus === "held" && s !== "returned" && <> <button className="link-btn" type="button" onClick={() => { if (confirm(`Refund the ${gbp(m.deposit)} deposit for ${b.reference}?`)) setDeposit(b.reference, "refunded"); }}>Refund deposit</button></>}
              </dd>
            </dl>
            {b.status === "confirmed" && m.balance > 0 && (
              <>
                <div className="form-actions" style={{ marginTop: 14 }}>
                  <button className="btn btn-primary btn-sm" type="button" onClick={() => setPaying(true)}>Record payment</button>
                  <CopyPayLink reference={b.reference} />
                </div>
                <p className="muted" style={{ marginTop: 8, fontSize: ".88rem" }}>Send the payment link to the customer. They can pay the balance by card on the website, all at once or in parts, and each payment appears here automatically.</p>
              </>
            )}
          </section>
        </div>

        <div className="stack">
          {c && (
            <section className="panel sticker" aria-labelledby="cust-title">
              <div className="panel-head"><h2 id="cust-title">{c.fullName}</h2></div>
              <dl className="dl">
                <dt>Customer since</dt><dd>{plainDay(c.createdAt)}</dd>
                <dt>Phone</dt><dd>{c.phone}</dd>
                <dt>Email</dt><dd style={{ wordBreak: "break-all" }}>{c.email}</dd>
                <dt>Address</dt><dd>{[c.address1, c.address2, c.town, c.postcode].filter(Boolean).join(", ")}</dd>
                <dt>Travelling</dt><dd>{plural(b.people, "person", "people")}{b.extraDriver ? ", extra driver" : ""}{b.pet ? ", small pet" : ""}</dd>
              </dl>
              <Link className="panel-link" href={`/customers/${c.id}`}>Open customer profile</Link>
            </section>
          )}
          {v && (
            <section className="panel sticker" aria-labelledby="veh-title">
              <div className="panel-head"><h2 id="veh-title">{v.name}</h2><Reg value={v.registration} /></div>
              <p className="muted">{v.category} · sleeps {v.berths} · {v.transmission} · {miles(v.mileage)}</p>
              <Link className="panel-link" href={`/vehicles/${v.slug}`}>Edit vehicle &amp; availability</Link>
            </section>
          )}
          <section className="panel sticker" aria-labelledby="docs-title">
            <div className="panel-head"><h2 id="docs-title">Documents</h2></div>
            <ul className="rows">
              {(["photo_id", "proof_of_address", "licence"] as DocumentKind[]).map((k) => {
                const d = docOf(db, b.customerId, k);
                return (
                  <li key={k}>
                    <span>{DOC_LABEL[k]}{k === "licence" && <span className="sub">Optional online, seen at collection</span>}</span>
                    {d ? <span className={`tag ${d.status === "verified" ? "ok" : "warn"}`}>{d.status === "verified" ? "Verified" : "To review"}</span> : <span className={`tag ${k === "licence" ? "muted" : "bad"}`}>Missing</span>}
                  </li>
                );
              })}
            </ul>
            <Link className="panel-link" href={`/documents?customer=${b.customerId}`}>Open documents</Link>
          </section>
          <section className="panel sticker form" aria-labelledby="notes-title">
            <h2 id="notes-title">Hire notes</h2>
            <label className="visually-hidden" htmlFor="notes">Hire notes</label>
            <textarea id="notes" className="textarea" value={notes ?? b.notes} onChange={(e) => { setNotes(e.target.value); setSavedNotes(false); }} placeholder="Anything to remember about this hire." />
            <div className="form-actions">
              <button className="btn btn-sm" type="button" disabled={notes === null || notes === b.notes} onClick={() => { saveBookingNotes(b.reference, notes ?? ""); setSavedNotes(true); }}>Save note</button>
              {savedNotes && <span className="saved" role="status">Saved</span>}
            </div>
          </section>
          <p className="muted" style={{ fontSize: ".85rem" }}>Created {longDay(b.createdAt)}.</p>
        </div>
      </div>
      <RecordPaymentDialog open={paying} onClose={() => setPaying(false)} reference={b.reference} />
    </>
  );
}
