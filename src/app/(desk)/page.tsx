"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { IdTag, PageHead, PayTag, ReadyTag, Figs, Reg, rowLink, useData } from "@/components/ui";
import { Download } from "@/components/Icons";
import { setRequestStatus } from "@/lib/actions";
import { customerOf, idStatus, inNextDays, money, readiness, sameMonth, stage, vehicleOf } from "@/lib/derive";
import { downloadCsv } from "@/lib/csv";
import { gbp, greeting, longDay, nightsBetween, plural, shortDay, todayISO } from "@/lib/format";

export default function Dashboard() {
  const db = useData();
  const router = useRouter();
  const today = todayISO();
  const live = db.bookings.filter((b) => b.status === "confirmed");
  const upcoming = live.filter((b) => stage(b, today) === "upcoming" && inNextDays(b.from, 30, today)).sort((a, b) => a.from.localeCompare(b.from));
  const requests = db.bookings.filter((b) => b.status === "pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const ready = upcoming.filter((b) => readiness(db, b) === "ready").length;
  const owing = live.filter((b) => stage(b, today) === "upcoming" && money(db, b).balance > 0).sort((a, b) => money(db, b).balance - money(db, a).balance);
  const owed = owing.reduce((s, b) => s + money(db, b).balance, 0);
  const startingThisMonth = live.filter((b) => sameMonth(b.from, today));
  const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(new Date(today + "T12:00:00Z"));
  const waitingDocs = upcoming.filter((b) => idStatus(db, b.customerId) !== "checked");

  const name = (id: string) => customerOf(db, id)?.fullName ?? "Unknown customer";
  const van = (slug: string) => vehicleOf(db, slug);

  function exportCsv() {
    downloadCsv(`upcoming-hires-${today}`, ["Pickup", "Return", "Reference", "Customer", "Vehicle", "Registration", "ID", "Total", "Paid", "Balance", "Status"],
      upcoming.map((b) => {
        const m = money(db, b);
        return [b.from, b.to, b.reference, name(b.customerId), van(b.vanSlug)?.name ?? "", van(b.vanSlug)?.registration ?? "", idStatus(db, b.customerId), m.total, m.paid, m.balance, readiness(db, b)];
      }));
  }

  return (
    <>
      <PageHead
        title={greeting()}
        intro={`${longDay(today)} · Leeds depot`}
        actions={<button className="btn" type="button" onClick={exportCsv}><Download /> Export CSV</button>}
      />
      <Figs items={[
        { label: "Upcoming hires", value: upcoming.length, note: "Collections in the next 30 days" },
        { label: "Ready to go", value: `${ready} of ${upcoming.length}`, note: "ID checked and balance clear" },
        { label: "Outstanding balances", value: gbp(owed), note: `Across ${plural(owing.length, "booking")}` },
        { label: `${monthName} hires`, value: gbp(startingThisMonth.reduce((s, b) => s + money(db, b).total, 0)), note: `${plural(startingThisMonth.length, "hire")} starting this month` },
      ]} />

      <div className="dash-row">
        {requests.length > 0 && (
          <section className="panel sticker" aria-labelledby="req-title">
            <div className="panel-head">
              <h2 id="req-title">New requests from the website</h2>
              <span className="tag dark">{requests.length}</span>
            </div>
            <p className="muted panel-note">Call or email the customer, then confirm or cancel.</p>
            <ul className="rows">
              {requests.map((b) => (
                <li key={b.reference}>
                  <span>
                    <Link href={`/bookings/${b.reference}`}><b>{name(b.customerId)}</b></Link>
                    <span className="sub">{b.reference} · {van(b.vanSlug)?.name} · {shortDay(b.from)} to {shortDay(b.to)}, {plural(nightsBetween(b.from, b.to), "night")} · {gbp(money(db, b).total)}</span>
                  </span>
                  <span className="form-actions">
                    <button className="btn btn-sm btn-primary" type="button" onClick={() => setRequestStatus(b.reference, "confirmed")}>Confirm</button>
                    <button className="btn btn-sm btn-danger" type="button" onClick={() => setRequestStatus(b.reference, "cancelled")}>Cancel</button>
                  </span>
                </li>
              ))}
            </ul>
            <Link className="panel-link" href="/bookings">Open bookings</Link>
          </section>
        )}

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

      <section aria-labelledby="up-title">
        <div className="panel-head">
          <h2 id="up-title">Upcoming hires</h2>
          <Link className="panel-link" href="/bookings">All bookings</Link>
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Pickup</th><th>Vehicle</th><th>Customer</th><th>ID check</th><th>Payment</th><th>Hire status</th></tr></thead>
            <tbody>
              {upcoming.length ? upcoming.map((b) => {
                const m = money(db, b);
                const v = van(b.vanSlug);
                return (
                  <tr key={b.reference} {...rowLink(router, `/bookings/${b.reference}`)}>
                    <td><b>{shortDay(b.from)}</b><span className="sub">Collect 15:00</span></td>
                    <td><b>{v?.name}</b><span className="sub">{v && <Reg value={v.registration} />}</span></td>
                    <td><Link className="strong" href={`/bookings/${b.reference}`}>{name(b.customerId)}</Link><span className="sub">{b.reference}</span></td>
                    <td><IdTag status={idStatus(db, b.customerId)} /></td>
                    <td><PayTag balance={m.balance} paid={m.paid} /></td>
                    <td><ReadyTag value={readiness(db, b)} /></td>
                  </tr>
                );
              }) : <tr className="empty-row"><td colSpan={6}>No collections in the next 30 days.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
