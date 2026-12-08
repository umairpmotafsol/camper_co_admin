"use client";

import Link from "next/link";
import { useState } from "react";
import { toggleBlock } from "@/lib/actions";
import { bookedNights, customerOf } from "@/lib/derive";
import { isoOf, monthLabel, parseDay, shortDay, todayISO } from "@/lib/format";
import type { Vehicle } from "@/lib/types";
import { ArrowLeft, ArrowRight } from "./Icons";
import { useData } from "./ui";

/** One van's month: booked nights (fixed), blocked dates (tap to release) and free dates (tap to block). */
export function BlockCalendar({ vehicle }: { vehicle: Vehicle }) {
  const db = useData();
  const t = todayISO();
  const [view, setView] = useState(() => ({ y: parseDay(t).getUTCFullYear(), m: parseDay(t).getUTCMonth() }));
  const booked = bookedNights(db, vehicle.slug);
  const blocked = new Set(vehicle.blockedDates);
  const lead = (new Date(Date.UTC(view.y, view.m, 1, 12)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(view.y, view.m + 1, 0, 12)).getUTCDate();
  const move = (n: number) => { const x = new Date(Date.UTC(view.y, view.m + n, 1, 12)); setView({ y: x.getUTCFullYear(), m: x.getUTCMonth() }); };

  return (
    <div className="form">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <div className="month-nav">
          <button className="icon-btn" type="button" aria-label="Previous month" onClick={() => move(-1)}><ArrowLeft /></button>
          <b>{monthLabel(view.y, view.m)}</b>
          <button className="icon-btn" type="button" aria-label="Next month" onClick={() => move(1)}><ArrowRight /></button>
        </div>
        <p className="legend"><span><i className="i-booked" /> Booked</span><span><i className="i-blocked" /> Blocked</span><span><i /> Available</span></p>
      </div>
      <div className="cal">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="dow">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={"x" + i} />)}
        {Array.from({ length: count }, (_, i) => {
          const d = isoOf(new Date(Date.UTC(view.y, view.m, i + 1, 12)));
          const b = booked.get(d);
          const cls = [b ? "booked" : blocked.has(d) ? "blocked" : "", d < t ? "past" : "", d === t ? "today" : ""].filter(Boolean).join(" ");
          if (b) {
            return <Link key={d} href={`/bookings/${b.reference}`} className={"cell " + cls} style={{ display: "grid", placeItems: "center", textDecoration: "none" }} title={`${b.reference} · ${customerOf(db, b.customerId)?.fullName}`} aria-label={`${shortDay(d)}, booked: ${b.reference}`}>{i + 1}</Link>;
          }
          return (
            <button key={d} type="button" className={cls} disabled={d < t} aria-pressed={blocked.has(d)} aria-label={`${shortDay(d)}, ${blocked.has(d) ? "blocked, tap to release" : "available, tap to block"}`} onClick={() => toggleBlock(vehicle.slug, d)}>
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="muted" style={{ fontSize: ".86rem" }}>Tap an available date to block it for servicing, repairs or owner use. Orange dates belong to a live booking and open it.</p>
    </div>
  );
}
