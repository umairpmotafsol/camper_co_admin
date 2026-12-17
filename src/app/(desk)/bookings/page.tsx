"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Plus } from "@/components/Icons";
import { IdTag, PageHead, PayTag, ReadyTag, Reg, Search, StageTag, Tabs, Who, matches, rowLink, useData } from "@/components/ui";
import { downloadCsv } from "@/lib/csv";
import { customerOf, idStatus, money, readiness, stage, vehicleOf, type Stage, refundPending } from "@/lib/derive";
import { gbp, shortDay, todayISO } from "@/lib/format";

type Filter = "all" | Stage | "refund";
const ORDER: Record<Stage, number> = { on_hire: 0, upcoming: 1, returned: 2, cancelled: 3 };

export default function BookingsPage() {
  const db = useData();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const today = todayISO();

  const rows = db.bookings
    .map((b) => ({ b, s: stage(b, today), c: customerOf(db, b.customerId), v: vehicleOf(db, b.vanSlug), m: money(db, b) }))
    .sort((x, y) => ORDER[x.s] - ORDER[y.s] || (x.s === "returned" || x.s === "cancelled" ? y.b.from.localeCompare(x.b.from) : x.b.from.localeCompare(y.b.from)));
  const count = (s: Stage) => rows.filter((r) => r.s === s).length;
  const refunds = rows.filter((r) => refundPending(r.b)).length;
  const shown = rows.filter((r) => (filter === "all" || (filter === "refund" ? refundPending(r.b) : r.s === filter)) && matches(q, r.b.reference, r.c?.fullName, r.c?.email, r.v?.name, r.v?.registration));

  function exportCsv() {
    downloadCsv(`bookings-${today}`, ["Reference", "Status", "Pickup", "Return", "Customer", "Email", "Phone", "Vehicle", "Registration", "People", "Total", "Paid", "Balance", "Deposit", "Source"],
      shown.map(({ b, s, c, v, m }) => [b.reference, s, b.from, b.to, c?.fullName ?? "", c?.email ?? "", c?.phone ?? "", v?.name ?? "", v?.registration ?? "", b.people, m.total, m.paid, m.balance, m.deposit, b.source]));
  }

  return (
    <>
      <PageHead
        title="Bookings"
        intro="Every hire, balance and piece of paperwork in one place."
        actions={<>
          <button className="btn" type="button" onClick={exportCsv}><Download /> Export</button>
          <Link className="btn btn-primary" href="/bookings/new"><Plus /> New booking</Link>
        </>}
      />
      <div className="toolbar">
        <Tabs label="Show bookings" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: rows.length },
          { value: "upcoming", label: "Upcoming", count: count("upcoming") },
          { value: "on_hire", label: "On hire", count: count("on_hire") },
          { value: "refund", label: "Refund pending", count: refunds },
          { value: "returned", label: "Completed", count: count("returned") },
          { value: "cancelled", label: "Cancelled", count: count("cancelled") },
        ]} />
        <Search label="Search bookings…" value={q} onChange={setQ} />
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Booking</th><th>Hire &amp; customer</th><th>Vehicle</th><th>ID</th><th>Payment</th><th>Status</th><th className="r">Total</th></tr></thead>
          <tbody>
            {shown.length ? shown.map(({ b, s, c, v, m }) => (
              <tr key={b.reference} {...rowLink(router, `/bookings/${b.reference}`)}>
                <td><Link className="strong" href={`/bookings/${b.reference}`}>{b.reference}</Link><span className="sub"><StageTag stage={s} /></span></td>
                <td><span className="sub">{shortDay(b.from)} → {shortDay(b.to)}</span><Who name={c?.fullName ?? "Unknown"} /></td>
                <td><b>{v?.name}</b><span className="sub">{v && <Reg value={v.registration} />} {v?.category}</span></td>
                <td><IdTag status={idStatus(db, b.customerId)} /></td>
                <td>{s === "cancelled" ? "—" : <PayTag balance={m.balance} paid={m.paid} />}</td>
                <td>{s === "upcoming" ? <ReadyTag value={readiness(db, b)} /> : refundPending(b) ? <span className="tag warn">Refund pending</span> : <StageTag stage={s} />}</td>
                <td className="r"><b>{gbp(m.total)}</b><span className="sub">{gbp(m.paid)} paid</span></td>
              </tr>
            )) : <tr className="empty-row"><td colSpan={7}>No bookings match. Try another filter or search.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Showing {shown.length} of {rows.length} bookings.</p>
    </>
  );
}
