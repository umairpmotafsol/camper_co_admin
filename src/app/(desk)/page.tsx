"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookingCard } from "@/components/BookingCard";
import { Figs, IdTag, PageHead, PayTag, Tabs, Who, rowLink, useData } from "@/components/ui";
import { Download } from "@/components/Icons";
import { customerOf, idStatus, inNextDays, money, refundPending, stage, vehicleOf } from "@/lib/derive";
import { downloadCsv } from "@/lib/csv";
import { gbp, greeting, longDay, nightsBetween, plural, shortDay, todayISO } from "@/lib/format";
import { OVERDUE_DAYS } from "@/lib/notifications";
import type { Booking } from "@/lib/types";

type Range = "7" | "14" | "30" | "60" | "all";
const RANGES: { value: Range; label: string }[] = [
  { value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }, { value: "60", label: "60 days" }, { value: "all", label: "All" },
];

/** "Today", "Tomorrow" or "In 5 days". */
function fromNow(iso: string, today: string) {
  const n = nightsBetween(today, iso);
  return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

/** The payment state as a card's pill. */
function payPill(balance: number, paid: number): { pill: string; tone: "ok" | "warn" | "bad" } {
  return balance === 0 ? { pill: "Paid", tone: "ok" } : paid ? { pill: "Part paid", tone: "warn" } : { pill: "Unpaid", tone: "bad" };
}

/** "Due back today", "Back tomorrow" or "Back Sat 19 Dec". */
function backText(iso: string, today: string) {
  const n = nightsBetween(today, iso);
  return n <= 0 ? "Due back today" : n === 1 ? "Back tomorrow" : `Back ${shortDay(iso)}`;
}

export default function Dashboard() {
  const db = useData();
  const router = useRouter();
  const [range, setRange] = useState<Range>("7");
  const today = todayISO();
  const live = db.bookings.filter((b) => b.status === "confirmed");
  // Out on hire: picked up before today, or today once the out sheet is done.
  const isOut = (b: Booking) => stage(b, today) === "on_hire" && (b.from < today || !!b.damage.collection);
  const out = live.filter(isOut).sort((a, b) => a.to.localeCompare(b.to));
  // Every hire still to be collected, today's pick-ups included.
  const comingUp = live.filter((b) => b.from >= today && !isOut(b)).sort((a, b) => a.from.localeCompare(b.from) || a.reference.localeCompare(b.reference));
  const upcoming = range === "all" ? comingUp : comingUp.filter((b) => inNextDays(b.from, Number(range), today));
  const rangeText = range === "all" ? "from today on" : `in the next ${range} days`;
  // ID and payment are overdue once pick-up is OVERDUE_DAYS away or less.
  const soon = comingUp.filter((b) => inNextDays(b.from, OVERDUE_DAYS, today));
  const overdueId = soon.filter((b) => idStatus(db, b.customerId) !== "checked");
  const overduePay = soon.filter((b) => money(db, b).balance > 0);
  const overdueSum = overduePay.reduce((s, b) => s + money(db, b).balance, 0);
  const refunds = db.bookings.filter(refundPending).sort((a, b) => a.to.localeCompare(b.to));

  const name = (id: string) => customerOf(db, id)?.fullName ?? "Unknown customer";
  const van = (slug: string) => vehicleOf(db, slug);

  function exportCsv() {
    downloadCsv(`upcoming-hires-${today}`, ["Pickup", "Return", "Reference", "Customer", "Vehicle", "Registration", "ID", "Total", "Paid", "Balance", "Agreement", "Out sheet"],
      upcoming.map((b) => {
        const m = money(db, b);
        return [b.from, b.to, b.reference, name(b.customerId), van(b.vanSlug)?.name ?? "", van(b.vanSlug)?.registration ?? "", idStatus(db, b.customerId), m.total, m.paid, m.balance, b.agreement.status, b.damage.collection ? "started" : "not started"];
      }));
  }

  return (
    <>
      <PageHead
        title={greeting()}
        intro={`${longDay(today)} · Leeds depot`}
        actions={<button className="btn" type="button" onClick={exportCsv}><Download /> Export upcoming hires</button>}
      />
      <Figs items={[
        { label: "Currently out", value: out.length, note: out.length ? `${out.filter((b) => b.to <= today).length} due back today` : "No vans on hire", href: "#out-title" },
        { label: "Upcoming hires", value: upcoming.length, note: `Collections ${rangeText}`, href: "#up-title" },
        { label: "Overdue ID", value: overdueId.length, note: `Not checked, collecting within ${OVERDUE_DAYS} days`, href: "#id-title", alert: overdueId.length > 0 },
        { label: "Overdue payments", value: overduePay.length, note: overduePay.length ? `${gbp(overdueSum)} owed, collecting within ${OVERDUE_DAYS} days` : `Nothing owed within ${OVERDUE_DAYS} days`, href: "#pay-title", alert: overduePay.length > 0 },
      ]} />

      <section className="dash-section" aria-labelledby="out-title">
        <div className="toolbar">
          <div className="dash-title"><h2 id="out-title">Currently out</h2><span className="tag dark">{out.length}</span></div>
          <Link className="full-link" href="/bookings?show=on_hire">Open full page</Link>
        </div>
        <div className="m-list">
          {out.length ? out.map((b) => {
            const m = money(db, b);
            const v = van(b.vanSlug);
            return (
              <BookingCard key={b.reference} href={`/bookings/${b.reference}`} plate={v?.registration} {...payPill(m.balance, m.paid)}
                name={name(b.customerId)} amount={m.balance ? `${gbp(m.balance)} due` : gbp(m.total)} amountDue={m.balance > 0}
                sub={`${v?.name} · ${b.reference}`} when={backText(b.to, today)} whenAlert={b.to <= today}
                actions={<>
                  <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
                  <Link className={`btn btn-sm${b.to <= today ? " btn-primary" : ""}`} href={`/bookings/${b.reference}/damage?sheet=in`}>In sheet</Link>
                </>} />
            );
          }) : <p className="m-empty">No vans are out on hire.</p>}
        </div>
        <div className="table-wrap has-mlist">
          <table className="t t-stack">
            <thead><tr><th>Back</th><th>Customer</th><th>Vehicle</th><th>Payment</th><th className="r"><span className="visually-hidden">Paperwork</span></th></tr></thead>
            <tbody>
              {out.length ? out.map((b) => {
                const m = money(db, b);
                const v = van(b.vanSlug);
                const dueToday = b.to <= today;
                return (
                  <tr key={b.reference} {...rowLink(router, `/bookings/${b.reference}`)}>
                    <td data-label="Back" className="nowrap"><b className={dueToday ? "due-today" : undefined}>{backText(b.to, today)}</b><span className="sub">Out since {shortDay(b.from)} · by 11:00</span></td>
                    <td data-label="Customer"><Link href={`/bookings/${b.reference}`}><Who name={name(b.customerId)} sub={b.reference} /></Link></td>
                    <td data-label="Vehicle"><b>{v?.name}</b><span className="sub">{v?.registration}</span></td>
                    <td data-label="Payment"><PayTag balance={m.balance} paid={m.paid} /></td>
                    <td className="r t-actions">
                      <span className="row-actions">
                        <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
                        <Link className={`btn btn-sm${dueToday ? " btn-primary" : ""}`} href={`/bookings/${b.reference}/damage?sheet=in`}>In sheet</Link>
                      </span>
                    </td>
                  </tr>
                );
              }) : <tr className="empty-row"><td colSpan={5}>No vans are out on hire.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dash-section" aria-labelledby="up-title">
        <div className="toolbar">
          <div className="dash-title"><h2 id="up-title">Upcoming hires</h2><span className="tag dark">{upcoming.length}</span></div>
          <Link className="full-link" href="/bookings?show=upcoming">Open full page</Link>
          <div className="range-tabs"><Tabs label="Show pick-ups in" value={range} onChange={setRange} options={RANGES} /></div>
        </div>
        <div className="m-list">
          {upcoming.length ? upcoming.map((b) => {
            const m = money(db, b);
            const v = van(b.vanSlug);
            return (
              <BookingCard key={b.reference} href={`/bookings/${b.reference}`} plate={v?.registration} {...payPill(m.balance, m.paid)}
                name={name(b.customerId)} amount={m.balance ? `${gbp(m.balance)} due` : gbp(m.total)} amountDue={m.balance > 0}
                sub={`${v?.name} · ${plural(m.nights, "night")}`} when={`${shortDay(b.from)} · ${fromNow(b.from, today).toLowerCase()}`}
                tags={<><span className="m-label">ID</span><IdTag status={idStatus(db, b.customerId)} /></>}
                actions={<>
                  <Link className="btn btn-sm" href={`/bookings/${b.reference}/agreement`}>Hire agreement</Link>
                  <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
                </>} />
            );
          }) : <p className="m-empty">No pick-ups {rangeText}.</p>}
        </div>
        <div className="table-wrap has-mlist">
          <table className="t t-stack">
            <thead><tr><th>Pick-up</th><th>Customer</th><th>Vehicle</th><th>Payment</th><th>Documents</th><th className="r"><span className="visually-hidden">Paperwork</span></th></tr></thead>
            <tbody>
              {upcoming.length ? upcoming.map((b) => {
                const m = money(db, b);
                const v = van(b.vanSlug);
                return (
                  <tr key={b.reference} {...rowLink(router, `/bookings/${b.reference}`)}>
                    <td data-label="Pick-up" className="nowrap"><b>{shortDay(b.from)}</b><span className="sub">{fromNow(b.from, today)} · {plural(m.nights, "night")}</span></td>
                    <td data-label="Customer"><Link href={`/bookings/${b.reference}`}><Who name={name(b.customerId)} sub={b.reference} /></Link></td>
                    <td data-label="Vehicle"><b>{v?.name}</b><span className="sub">{v?.registration}</span></td>
                    <td data-label="Payment"><PayTag balance={m.balance} paid={m.paid} /></td>
                    <td data-label="Documents"><IdTag status={idStatus(db, b.customerId)} /></td>
                    <td className="r t-actions">
                      <span className="row-actions">
                        <Link className="btn btn-sm" href={`/bookings/${b.reference}/agreement`}>Hire agreement</Link>
                        <Link className="btn btn-sm" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
                      </span>
                    </td>
                  </tr>
                );
              }) : <tr className="empty-row"><td colSpan={6}>No pick-ups {rangeText}.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="dash-row dash-row-3">
        <section className="panel sticker" aria-labelledby="id-title">
          <div className="panel-head"><h2 id="id-title">Overdue ID</h2><span className={`tag ${overdueId.length ? "bad" : "dark"}`}>{overdueId.length}</span></div>
          <p className="muted panel-note">Collecting within {OVERDUE_DAYS} days without checked ID.</p>
          {overdueId.length ? (
            <ul className="rows">
              {overdueId.map((b) => (
                <li key={b.reference}>
                  <span><Link href={`/documents?customer=${b.customerId}`}><b>{name(b.customerId)}</b></Link><span className="sub">{b.reference} · {van(b.vanSlug)?.name} · {shortDay(b.from)}</span></span>
                  <IdTag status={idStatus(db, b.customerId)} />
                </li>
              ))}
            </ul>
          ) : <p className="muted">Everyone collecting soon has checked ID.</p>}
          <Link className="panel-link" href="/documents">Open documents</Link>
        </section>
        <section className="panel sticker" aria-labelledby="pay-title">
          <div className="panel-head"><h2 id="pay-title">Overdue payments</h2><span className={`tag ${overduePay.length ? "bad" : "dark"}`}>{overduePay.length}</span></div>
          <p className="muted panel-note">Collecting within {OVERDUE_DAYS} days with money still owed.</p>
          {overduePay.length ? (
            <ul className="rows">
              {overduePay.map((b) => (
                <li key={b.reference}>
                  <span><Link href={`/bookings/${b.reference}`}><b>{name(b.customerId)}</b></Link><span className="sub">{b.reference} · {shortDay(b.from)} · {gbp(money(db, b).paid)} paid</span></span>
                  <b className="owed">{gbp(money(db, b).balance)}</b>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Everyone collecting soon has paid.</p>}
          <Link className="panel-link" href="/customers?show=due">Open payments</Link>
        </section>
        <section className="panel sticker" aria-labelledby="refund-title">
          <div className="panel-head"><h2 id="refund-title">Refunds pending</h2><span className="tag dark">{refunds.length}</span></div>
          <p className="muted panel-note">Back with the in sheet done. Compare it with the out sheet and settle the deposit.</p>
          {refunds.length ? (
            <ul className="rows">
              {refunds.map((b) => (
                <li key={b.reference}>
                  <span><Link href={`/bookings/${b.reference}/report`}><b>{name(b.customerId)}</b></Link><span className="sub">{b.reference} · {van(b.vanSlug)?.name} · {gbp(money(db, b).deposit)} held</span></span>
                  <Link className="btn btn-sm btn-primary" href={`/bookings/${b.reference}/report`}>Compare</Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No deposits waiting to be settled.</p>}
        </section>
      </div>
    </>
  );
}
