"use client";

import Link from "next/link";
import { useState } from "react";
import { BlockCalendar } from "@/components/BlockCalendar";
import { ArrowLeft, ArrowRight } from "@/components/Icons";
import { Figs, PageHead, useData } from "@/components/ui";
import { clearMonthBlocks, toggleBlock } from "@/lib/actions";
import { bookedNights, customerOf, vehicleStatus } from "@/lib/derive";
import { isoOf, monthLabel, parseDay, plural, shortDay, todayISO } from "@/lib/format";

export default function AvailabilityPage() {
  const db = useData();
  const t = todayISO();
  const [view, setView] = useState(() => ({ y: parseDay(t).getUTCFullYear(), m: parseDay(t).getUTCMonth() }));
  const [pick, setPick] = useState(db.vehicles[0]?.slug ?? "");
  const picked = db.vehicles.find((v) => v.slug === pick);
  const count = new Date(Date.UTC(view.y, view.m + 1, 0, 12)).getUTCDate();
  const days = Array.from({ length: count }, (_, i) => isoOf(new Date(Date.UTC(view.y, view.m, i + 1, 12))));
  const month = days[0].slice(0, 7);
  const move = (n: number) => { const x = new Date(Date.UTC(view.y, view.m + n, 1, 12)); setView({ y: x.getUTCFullYear(), m: x.getUTCMonth() }); };

  const rows = db.vehicles.map((v) => ({ v, booked: bookedNights(db, v.slug), blocked: new Set(v.blockedDates), status: vehicleStatus(db, v, t) }));
  const onHire = rows.filter((r) => r.status === "on_hire").length;
  const unavailable = rows.filter((r) => r.status !== "on_hire" && (r.status !== "available" || r.blocked.has(t))).length;
  const monthBlocks = rows.reduce((n, r) => n + days.filter((d) => d >= t && r.blocked.has(d)).length, 0);

  return (
    <>
      <PageHead
        title="Availability"
        intro="Every van, day by day. Tap a free day to block it for servicing or owner use; tap a blocked day to release it."
        actions={<button className="btn" type="button" disabled={!monthBlocks} onClick={() => { if (confirm(`Release ${plural(monthBlocks, "blocked date")} in ${monthLabel(view.y, view.m)}?`)) clearMonthBlocks(month); }}>Clear month&apos;s blocks</button>}
      />
      <Figs items={[
        { label: "Available today", value: rows.length - onHire - unavailable, note: `of ${rows.length} vans` },
        { label: "On hire", value: onHire },
        { label: "Blocked or off the road", value: unavailable, note: "blocked today, in prep or off road" },
      ]} />
      {/* Phones: one van at a time, as a month calendar. */}
      <div className="fleet-phone">
        <div className="field">
          <label htmlFor="pick-van">Vehicle</label>
          <select id="pick-van" className="select" value={pick} onChange={(e) => setPick(e.target.value)}>
            {db.vehicles.map((v) => <option key={v.slug} value={v.slug}>{v.name} · {v.registration}</option>)}
          </select>
        </div>
        {picked && <section className="panel sticker"><BlockCalendar vehicle={picked} /></section>}
      </div>
      <div className="toolbar fleet-toolbar">
        <div className="month-nav">
          <button className="icon-btn" type="button" aria-label="Previous month" onClick={() => move(-1)}><ArrowLeft /></button>
          <b>{monthLabel(view.y, view.m)}</b>
          <button className="icon-btn" type="button" aria-label="Next month" onClick={() => move(1)}><ArrowRight /></button>
        </div>
        <p className="legend"><span><i className="i-booked" /> Booked</span><span><i className="i-blocked" /> Blocked</span><span><i /> Free</span><span><i className="i-today" /> Today</span></p>
      </div>
      <div className="fleet">
        <table>
          <thead>
            <tr>
              <th className="veh" scope="col">Vehicle</th>
              {days.map((d) => <th key={d} scope="col" className={d === t ? "today" : undefined}>{parseDay(d).toLocaleDateString("en-GB", { weekday: "narrow", timeZone: "UTC" })}<br />{Number(d.slice(8))}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ v, booked, blocked }) => (
              <tr key={v.slug}>
                <th className="veh" scope="row"><Link href={`/vehicles/${v.slug}#dates`}><b>{v.name}</b></Link><span>{v.registration}</span></th>
                {days.map((d) => {
                  const b = booked.get(d);
                  const past = d < t;
                  if (b) {
                    const who = customerOf(db, b.customerId)?.fullName ?? "";
                    return <td key={d} className={d === t ? "today" : undefined}><Link href={`/bookings/${b.reference}`} className="cell booked" style={{ display: "block", width: 28, height: 28, margin: "6px auto", borderRadius: 4, border: "1.5px solid var(--brand-deep)" }} title={`${b.reference} · ${who}`} aria-label={`${v.name}, ${shortDay(d)}: booked by ${who}`} /></td>;
                  }
                  const isBlocked = blocked.has(d);
                  return (
                    <td key={d} className={d === t ? "today" : undefined}>
                      <button
                        type="button"
                        className={[isBlocked && "blocked", past && !isBlocked && "past"].filter(Boolean).join(" ")}
                        disabled={past}
                        aria-pressed={isBlocked}
                        aria-label={`${v.name}, ${shortDay(d)}: ${isBlocked ? "blocked, tap to release" : past ? "past" : "free, tap to block"}`}
                        onClick={() => toggleBlock(v.slug, d)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Orange days belong to a confirmed booking and open it. Blocked days can&apos;t be booked on the website.</p>
    </>
  );
}
