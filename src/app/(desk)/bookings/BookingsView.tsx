"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BookingCard } from "@/components/BookingCard";
import { Download, Plus } from "@/components/Icons";
import { IdTag, PageHead, PayTag, ReadyTag, Search, StageTag, Tabs, Who, matches, rowLink, useData } from "@/components/ui";
import { downloadCsv } from "@/lib/csv";
import { STAGE_LABEL, customerOf, idStatus, money, readiness, stage, vehicleOf, type Stage, refundPending } from "@/lib/derive";
import { gbp, shortDay, todayISO } from "@/lib/format";

type Filter = "all" | Stage | "refund";
const ORDER: Record<Stage, number> = { on_hire: 0, upcoming: 1, returned: 2, cancelled: 3 };

/** Every booking. ?show= picks a tab (upcoming, on_hire, refund, returned, cancelled) and ?q= searches. */
export function BookingsView() {
  const params = useSearchParams();
  // A new search from the top bar starts the list afresh.
  return <BookingsList key={params.toString()} show={params.get("show")} search={params.get("q") ?? ""} />;
}

function BookingsList({ show, search }: { show: string | null; search: string }) {
  const db = useData();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>(show && ["upcoming", "on_hire", "refund", "returned", "cancelled"].includes(show) ? (show as Filter) : "all");
  const [q, setQ] = useState(search);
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
      <div className="m-list">
        {shown.length ? shown.map(({ b, s, c, v, m }) => {
          const pending = refundPending(b);
          return (
            <BookingCard key={b.reference} href={`/bookings/${b.reference}`} plate={v?.registration}
              pill={pending ? "Refund pending" : STAGE_LABEL[s]} tone={pending ? "warn" : s === "on_hire" ? "dark" : s === "cancelled" ? "bad" : s === "returned" ? "plain" : "ok"}
              name={c?.fullName ?? "Unknown"} amount={s !== "cancelled" && m.balance ? `${gbp(m.balance)} due` : gbp(m.total)} amountDue={s !== "cancelled" && m.balance > 0}
              sub={`${v?.name} · ${b.reference}`} when={`${shortDay(b.from)} → ${shortDay(b.to)}`}
              tags={<><span className="m-label">ID</span><IdTag status={idStatus(db, b.customerId)} /></>}
              actions={(s === "upcoming" || s === "on_hire" || pending) ? <>
                {s === "upcoming" && <Link className="btn btn-sm" href={`/bookings/${b.reference}/agreement`}>Hire agreement</Link>}
                {(s === "upcoming" || s === "on_hire") && <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>}
                {s === "on_hire" && <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=in`}>In sheet</Link>}
                {pending && <Link className="btn btn-sm btn-primary" href={`/bookings/${b.reference}/report`}>Compare &amp; refund</Link>}
              </> : undefined} />
          );
        }) : <p className="m-empty">No bookings match. Try another filter or search.</p>}
      </div>
      <div className="table-wrap has-mlist">
        <table className="t t-stack">
          <thead><tr><th>Booking</th><th>Customer &amp; dates</th><th>Documents</th><th>Payment</th><th className="r"><span className="visually-hidden">Paperwork</span></th></tr></thead>
          <tbody>
            {shown.length ? shown.map(({ b, s, c, v, m }) => (
              <tr key={b.reference} {...rowLink(router, `/bookings/${b.reference}`)}>
                <td data-label="Booking">
                  <Link className="strong" href={`/bookings/${b.reference}`}>{b.reference}</Link>
                  <span className="sub tag-line">{refundPending(b) ? <span className="tag warn">Refund pending</span> : <StageTag stage={s} />}{s === "upcoming" && <ReadyTag value={readiness(db, b)} />}</span>
                  <span className="sub">{v?.name} · {v?.registration}</span>
                </td>
                <td data-label="Customer"><Who name={c?.fullName ?? "Unknown"} sub={`${shortDay(b.from)} → ${shortDay(b.to)}`} /></td>
                <td data-label="Documents"><IdTag status={idStatus(db, b.customerId)} /></td>
                <td data-label="Payment">{s === "cancelled" ? <span className="sub">Cancelled</span> : <PayTag balance={m.balance} paid={m.paid} />}<span className="sub">{gbp(m.total)} total</span></td>
                <td className="r t-actions">
                  <span className="row-actions">
                    {s === "upcoming" && <>
                      <Link className="btn btn-sm" href={`/bookings/${b.reference}/agreement`}>Hire agreement</Link>
                      <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
                    </>}
                    {s === "on_hire" && <>
                      <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
                      <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=in`}>In sheet</Link>
                    </>}
                    {refundPending(b) && <Link className="btn btn-sm btn-primary" href={`/bookings/${b.reference}/report`}>Compare &amp; refund</Link>}
                  </span>
                </td>
              </tr>
            )) : <tr className="empty-row"><td colSpan={5}>No bookings match. Try another filter or search.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Showing {shown.length} of {rows.length} bookings.</p>
    </>
  );
}
