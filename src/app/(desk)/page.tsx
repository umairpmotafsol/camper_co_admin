"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Figs, IdTag, PageHead, PayTag, Tabs, Who, rowLink, useData } from "@/components/ui";
import { Download } from "@/components/Icons";
import { customerOf, idStatus, inNextDays, money, sameMonth, stage, vehicleOf, refundPending } from "@/lib/derive";
import { downloadCsv } from "@/lib/csv";
import { gbp, greeting, longDay, nightsBetween, plural, shortDay, todayISO } from "@/lib/format";

type Range = "7" | "14" | "30" | "60" | "all";
const RANGES: { value: Range; label: string }[] = [
  { value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }, { value: "60", label: "60 days" }, { value: "all", label: "All" },
];

/** "Today", "Tomorrow" or "In 5 days". */
function fromNow(iso: string, today: string) {
  const n = nightsBetween(today, iso);
  return n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

export default function Dashboard() {
  const db = useData();
  const router = useRouter();
  const [range, setRange] = useState<Range>("7");
  const today = todayISO();
  const live = db.bookings.filter((b) => b.status === "confirmed");
  // Every hire still to be collected, today's pick-ups included.
  const comingUp = live.filter((b) => b.from >= today).sort((a, b) => a.from.localeCompare(b.from) || a.reference.localeCompare(b.reference));
  const upcoming = range === "all" ? comingUp : comingUp.filter((b) => inNextDays(b.from, Number(range), today));
  const rangeText = range === "all" ? "from today on" : `in the next ${range} days`;
  const owing = live.filter((b) => stage(b, today) === "upcoming" && money(db, b).balance > 0).sort((a, b) => money(db, b).balance - money(db, a).balance);
  const owed = owing.reduce((s, b) => s + money(db, b).balance, 0);
  const startingThisMonth = live.filter((b) => sameMonth(b.from, today));
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(new Date(today + "T12:00:00Z"));
  const refunds = db.bookings.filter(refundPending).sort((a, b) => a.to.localeCompare(b.to));
  const waitingDocs = comingUp.filter((b) => inNextDays(b.from, 30, today) && idStatus(db, b.customerId) !== "checked");

  const name = (id: string) => customerOf(db, id)?.fullName ?? "Unknown customer";
  const van = (slug: string) => vehicleOf(db, slug);

  function exportCsv() {
    downloadCsv(`upcoming-hires-${today}`, ["Pickup", "Return", "Reference", "Customer", "Vehicle", "Registration", "ID", "Total", "Paid", "Balance", "Agreement", "Damage sheet"],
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
        { label: "Upcoming hires", value: upcoming.length, note: `Collections ${rangeText}` },
        { label: "Outstanding balances", value: gbp(owed), note: `Across ${plural(owing.length, "booking")}` },
        { label: `${monthName} hires`, value: gbp(startingThisMonth.reduce((s, b) => s + money(db, b).total, 0)), note: `${plural(startingThisMonth.length, "hire")} starting this month` },
      ]} />

      <section className="dash-section" aria-labelledby="up-title">
        <div className="toolbar">
          <div className="dash-title"><h2 id="up-title">Upcoming bookings</h2><span className="tag dark">{upcoming.length}</span></div>
          <Tabs label="Show pick-ups in" value={range} onChange={setRange} options={RANGES} />
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Pick-up</th><th>Customer</th><th>Vehicle</th><th>Payment</th><th>Documents</th><th className="r"><span className="visually-hidden">Paperwork</span></th></tr></thead>
            <tbody>
              {upcoming.length ? upcoming.map((b) => {
                const m = money(db, b);
                const v = van(b.vanSlug);
                return (
                  <tr key={b.reference} {...rowLink(router, `/bookings/${b.reference}`)}>
                    <td className="nowrap"><b>{shortDay(b.from)}</b><span className="sub">{fromNow(b.from, today)} · {plural(m.nights, "night")}</span></td>
                    <td><Link href={`/bookings/${b.reference}`}><Who name={name(b.customerId)} sub={b.reference} /></Link></td>
                    <td><b>{v?.name}</b><span className="sub">{v?.registration}</span></td>
                    <td><PayTag balance={m.balance} paid={m.paid} /></td>
                    <td><IdTag status={idStatus(db, b.customerId)} /></td>
                    <td className="r">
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

      <div className="dash-row">
        <section className="panel sticker" aria-labelledby="refund-title">
          <div className="panel-head"><h2 id="refund-title">Refunds pending</h2><span className="tag dark">{refunds.length}</span></div>
          <p className="muted panel-note">Vans back with the in sheet done. Compare it with the out sheet, then refund in full, refund minus deductions, or keep the deposit.</p>
          {refunds.length ? (
            <ul className="rows">
              {refunds.map((b) => (
                <li key={b.reference}>
                  <span><Link href={`/bookings/${b.reference}/report`}><b>{name(b.customerId)}</b></Link><span className="sub">{b.reference} · {van(b.vanSlug)?.name} · back {shortDay(b.to)} · {gbp(money(db, b).deposit)} deposit held</span></span>
                  <Link className="btn btn-sm btn-primary" href={`/bookings/${b.reference}/report`}>Compare &amp; refund</Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">No deposits waiting to be settled.</p>}
        </section>
        <section className="panel sticker" aria-labelledby="docs-title">
          <div className="panel-head"><h2 id="docs-title">Waiting on documents</h2><span className="tag dark">{waitingDocs.length}</span></div>
          <p className="muted panel-note">Customers collecting in the next 30 days without checked ID.</p>
          {waitingDocs.length ? (
            <ul className="rows">
              {waitingDocs.map((b) => (
                <li key={b.reference}>
                  <span><Link href={`/customers/${b.customerId}`}><b>{name(b.customerId)}</b></Link><span className="sub">{b.reference} · {van(b.vanSlug)?.name} · {shortDay(b.from)}</span></span>
                  <IdTag status={idStatus(db, b.customerId)} />
                </li>
              ))}
            </ul>
          ) : <p className="muted">Everyone collecting soon has sent their documents.</p>}
          <Link className="panel-link" href="/documents">Open documents</Link>
        </section>
      </div>
    </>
  );
}
