"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { CustomerForm } from "@/components/CustomerForm";
import { Plus } from "@/components/Icons";
import { MarkReceived } from "@/components/PaymentDialog";
import { Figs, IdTag, PageHead, PayTag, ReadyTag, Reg, StageTag, Tabs, rowLink, useData } from "@/components/ui";
import { requestDocuments, updateCustomer } from "@/lib/actions";
import { DOC_LABEL, REQUIRED_DOCS, bookingsOf, customerStats, docOf, idStatus, money, readiness, stage, vehicleOf } from "@/lib/derive";
import { dayYear, gbp, plainDay, plural, shortDay } from "@/lib/format";
import type { DocumentKind } from "@/lib/types";

type Tab = "bookings" | "payments" | "documents" | "notes";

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
        { label: "Next hire", value: s.next ? shortDay(s.next.from) : "—", note: s.next ? vehicleOf(db, s.next.vanSlug)?.name : "Nothing booked" },
      ]} />

      <div className="toolbar">
        <Tabs label="Customer records" value={tab} onChange={setTab} options={[
          { value: "bookings", label: "Bookings", count: own.length },
          { value: "payments", label: "Payments", count: payments.length },
          { value: "documents", label: "Documents", count: docs.length },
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
                    <td>{b.status === "confirmed" && <span className="form-actions"><Link href={`/bookings/${b.reference}/agreement`}>Agreement</Link><Link href={`/bookings/${b.reference}/damage`}>Damage</Link></span>}</td>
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
                  <td>{p.status === "pending" ? "Card or transfer" : p.method}</td>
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
