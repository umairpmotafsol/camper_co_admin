"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { CustomerForm } from "@/components/CustomerForm";
import { Plus } from "@/components/Icons";
import { MarkReceived } from "@/components/PaymentDialog";
import { Figs, IdTag, PageHead, PayTag, ReadyTag, Reg, StageTag, Tabs, rowLink, useData } from "@/components/ui";
import { adjustCredit, requestDocuments, updateCustomer } from "@/lib/actions";
import { DOC_LABEL, REQUIRED_DOCS, bookingsOf, creditOf, customerStats, docOf, idStatus, methodLabel, money, readiness, stage, vehicleOf } from "@/lib/derive";
import { dayYear, gbp, plainDay, plural, shortDay } from "@/lib/format";
import type { DocumentKind } from "@/lib/types";

type Tab = "bookings" | "payments" | "documents" | "notes" | "credit";

export function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = use(params).id;
  const db = useData();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("bookings");
  const [editing, setEditing] = useState(false);
  const [notes, setNotes] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const c = db.customers.find((x) => x.id === id);
  if (!c) return <PageHead title="Customer not found" back={{ href: "/customers", label: "All customers" }} />;

  const own = bookingsOf(db, c.id);
  const refs = new Set(own.map((b) => b.reference));
  const payments = db.payments.filter((p) => refs.has(p.reference)).sort((a, b) => b.date.localeCompare(a.date));
  const docs = db.documents.filter((d) => d.customerId === c.id).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  const s = customerStats(db, c.id);
  const credit = creditOf(db, c.id);
  const creditHistory = (db.credits ?? []).filter((x) => x.customerId === c.id);
  const missing = REQUIRED_DOCS.filter((k) => !docOf(db, c.id, k));
  const requests = db.documentRequests.filter((r) => r.customerId === c.id);

  return (
    <>
      <PageHead
        back={{ href: "/customers", label: "All customers" }}
        title={c.fullName}
        intro={`Customer since ${plainDay(c.createdAt)} · ${plural(s.hires, "hire")} · ${c.phone} · ${c.email}`}
        tags={<><IdTag status={idStatus(db, c.id)} />{[c.address1, c.address2, c.town, c.postcode].some(Boolean) && <span className="tag muted">{[c.address1, c.address2, c.town, c.postcode].filter(Boolean).join(", ")}</span>}</>}
        actions={<>
          <button className="btn" type="button" onClick={() => setEditing(!editing)}>{editing ? "Close" : "Edit details"}</button>
          <Link className="btn btn-primary" href={`/bookings/new?customer=${c.id}`}><Plus /> New booking</Link>
        </>}
      />
      {editing && (
        <section className="panel sticker" style={{ marginBottom: 20 }}>
          <CustomerForm initial={c} submitLabel="Save details" onSubmit={(d) => { updateCustomer(c.id, d); setEditing(false); }} onCancel={() => setEditing(false)} />
        </section>
      )}
      <Figs items={[
        { label: "Total hires", value: s.hires, note: "Confirmed bookings" },
        { label: "Lifetime spend", value: gbp(s.spent), note: "Hire charges paid" },
        { label: "Outstanding", value: gbp(s.outstanding), note: "Balance to collect" },
        { label: "Account credit", value: gbp(credit), note: credit ? "To use on a future hire" : "None" },
        { label: "Next hire", value: s.next ? shortDay(s.next.from) : "—", note: s.next ? vehicleOf(db, s.next.vanSlug)?.name : "Nothing booked" },
      ]} />

      <div className="toolbar">
        <Tabs label="Customer records" value={tab} onChange={setTab} options={[
          { value: "bookings", label: "Bookings", count: own.length },
          { value: "payments", label: "Payments", count: payments.length },
          { value: "documents", label: "Documents", count: docs.length },
          { value: "credit", label: "Credit", count: creditHistory.length },
          { value: "notes", label: "Notes" },
        ]} />
      </div>

      {tab === "bookings" && (
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Booking</th><th>Dates</th><th>Vehicle</th><th>Payment</th><th>Status</th><th className="r">Total</th><th>Paperwork</th></tr></thead>
            <tbody>
              {own.length ? own.map((b) => {
                const m = money(db, b), st = stage(b), v = vehicleOf(db, b.vanSlug);
                return (
                  <tr key={b.reference} {...rowLink(router, `/bookings/${b.reference}`)}>
                    <td><Link className="strong" href={`/bookings/${b.reference}`}>{b.reference}</Link><span className="sub"><StageTag stage={st} /></span></td>
                    <td>{shortDay(b.from)} → {shortDay(b.to)}</td>
                    <td><b>{v?.name}</b><span className="sub">{v && <Reg value={v.registration} />}</span></td>
                    <td>{st === "cancelled" ? "—" : <PayTag balance={m.balance} paid={m.paid} />}</td>
                    <td>{st === "upcoming" ? <ReadyTag value={readiness(db, b)} /> : <StageTag stage={st} />}</td>
                    <td className="r">{gbp(m.total)}</td>
                    <td>{b.status === "confirmed" && <span className="form-actions"><Link href={`/bookings/${b.reference}/agreement`}>Agreement</Link><Link href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link><Link href={`/bookings/${b.reference}/damage?sheet=in`}>In sheet</Link></span>}</td>
                  </tr>
                );
              }) : <tr className="empty-row"><td colSpan={7}>No bookings yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === "payments" && (
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Date</th><th>Booking</th><th>Description</th><th>Method</th><th className="r">Amount</th><th>Status</th></tr></thead>
            <tbody>
              {payments.length ? payments.map((p) => (
                <tr key={p.id}>
                  <td>{dayYear(p.date)}</td>
                  <td><Link href={`/bookings/${p.reference}`}>{p.reference}</Link></td>
                  <td>{p.kind}</td>
                  <td>{methodLabel(p)}</td>
                  <td className="r">{gbp(p.kind === "Deposit refund" ? -p.amount : p.amount)}</td>
                  <td>{p.status === "received" ? <span className="tag ok">Received</span> : <span className="stack" style={{ gap: 6 }}><span className="tag warn">Requested</span><MarkReceived id={p.id} /></span>}</td>
                </tr>
              )) : <tr className="empty-row"><td colSpan={6}>No payments yet.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {tab === "documents" && (
        <section className="panel sticker">
          <ul className="rows">
            {(["photo_id", "proof_of_address", "licence"] as DocumentKind[]).map((k) => {
              const d = docOf(db, c.id, k);
              const r = requests.find((x) => x.kind === k);
              return (
                <li key={k}>
                  <span><b>{DOC_LABEL[k]}</b><span className="sub">{d ? `${d.fileName} · uploaded ${plainDay(d.uploadedAt)}` : r ? `Requested ${plainDay(r.requestedAt)}` : k === "licence" ? "Optional online, seen at collection" : "Not uploaded"}</span></span>
                  {d ? <span className={`tag ${d.status === "verified" ? "ok" : "warn"}`}>{d.status === "verified" ? "Verified" : "To review"}</span> : <span className={`tag ${k === "licence" ? "muted" : "bad"}`}>Missing</span>}
                </li>
              );
            })}
          </ul>
          <div className="form-actions" style={{ marginTop: 14 }}>
            <Link className="btn btn-sm" href={`/documents?customer=${c.id}`}>Open in documents</Link>
            {missing.length > 0 && <button className="btn btn-sm btn-primary" type="button" onClick={() => requestDocuments(c.id, missing)}>Request {missing.map((k) => DOC_LABEL[k].toLowerCase()).join(" and ")}</button>}
          </div>
        </section>
      )}

      {tab === "credit" && <CreditPanel customerId={c.id} name={c.fullName} />}

      {tab === "notes" && (
        <section className="panel sticker form">
          <label className="visually-hidden" htmlFor="cnotes">Notes about {c.fullName}</label>
          <textarea id="cnotes" className="textarea" value={notes ?? c.notes} onChange={(e) => { setNotes(e.target.value); setSaved(false); }} placeholder="Preferences, past issues, anything worth remembering." />
          <div className="form-actions">
            <button className="btn btn-sm" type="button" disabled={notes === null || notes === c.notes} onClick={() => { updateCustomer(c.id, { notes: notes ?? "" }); setSaved(true); }}>Save notes</button>
            {saved && <span className="saved" role="status">Saved</span>}
          </div>
        </section>
      )}
    </>
  );
}

/** A customer's account credit: the balance, every change, and adding or taking away credit by hand. */
function CreditPanel({ customerId, name }: { customerId: string; name: string }) {
  const db = useData();
  const [mode, setMode] = useState<"add" | "remove">("add");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const credit = creditOf(db, customerId);
  const history = (db.credits ?? []).filter((x) => x.customerId === customerId).sort((a, b) => b.at.localeCompare(a.at));

  function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      adjustCredit(customerId, (mode === "add" ? 1 : -1) * Number(amount), reason);
      setAmount(""); setReason(""); setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="cols">
      <section className="panel sticker" aria-labelledby="credit-title">
        <div className="panel-head"><h2 id="credit-title">Credit history</h2></div>
        {history.length ? (
          <ul className="rows credit-list">
            {history.map((x) => (
              <li key={x.id}>
                <span>{x.reason}{x.reference && <> · <Link href={`/bookings/${x.reference}`}>{x.reference}</Link></>}<span className="sub">{plainDay(x.at)}</span></span>
                <b className={x.amount < 0 ? "muted" : undefined}>{x.amount > 0 ? "+" : "−"}{gbp(Math.abs(x.amount))}</b>
              </li>
            ))}
          </ul>
        ) : <p className="muted">{name} has never had account credit. It&apos;s added when a booking is cancelled with credit, or by hand here.</p>}
      </section>
      <aside className="panel sticker form" aria-labelledby="adjust-title">
        <h2 id="adjust-title">Account credit</h2>
        <p className="credit-total">{gbp(credit)}</p>
        <p className="muted" style={{ fontSize: ".88rem" }}>Offered when you make a new booking for {name.split(" ")[0]}, and can be applied on any booking with a balance.</p>
        <form className="form" onSubmit={save}>
          <div className="segment" role="group" aria-label="Add or take away">
            <button type="button" aria-pressed={mode === "add"} onClick={() => setMode("add")}>Add credit</button>
            <button type="button" aria-pressed={mode === "remove"} onClick={() => setMode("remove")} disabled={credit <= 0}>Take away</button>
          </div>
          <span className="money-field"><span aria-hidden="true">£</span><input className="input" inputMode="numeric" aria-label="Amount in pounds" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} /></span>
          <input className="input" aria-label="Reason" placeholder={mode === "add" ? "Reason, e.g. Goodwill for the heater fault" : "Reason, e.g. Refunded by bank transfer"} value={reason} onChange={(e) => setReason(e.target.value)} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={!(Number(amount) > 0) || !reason.trim()}>{mode === "add" ? "Add" : "Take away"} {Number(amount) > 0 ? gbp(Number(amount)) : "credit"}</button>
        </form>
      </aside>
    </div>
  );
}
