"use client";

import { useState } from "react";
import { setPrices } from "@/lib/actions";
import { bookedNights, nightPrice } from "@/lib/derive";
import { daysOf, addDays, gbp, isoOf, monthLabel, parseDay, plural, shortDay, todayISO } from "@/lib/format";
import type { Vehicle } from "@/lib/types";
import { ArrowLeft, ArrowRight } from "./Icons";
import { useData } from "./ui";

/** One van's nightly prices, a month at a time. Pick dates (tap, shift-tap for a run, or the quick
    buttons), then give them a price or put them back to the standard price. */
export function PriceCalendar({ vehicle }: { vehicle: Vehicle }) {
  const db = useData();
  const t = todayISO();
  const [view, setView] = useState(() => ({ y: parseDay(t).getUTCFullYear(), m: parseDay(t).getUTCMonth() }));
  const [picked, setPicked] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [price, setPrice] = useState("");
  const [done, setDone] = useState("");

  const booked = bookedNights(db, vehicle.slug);
  const lead = (new Date(Date.UTC(view.y, view.m, 1, 12)).getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(view.y, view.m + 1, 0, 12)).getUTCDate();
  const days = Array.from({ length: count }, (_, i) => isoOf(new Date(Date.UTC(view.y, view.m, i + 1, 12))));
  const open = days.filter((d) => d >= t);
  const move = (n: number) => { const x = new Date(Date.UTC(view.y, view.m + n, 1, 12)); setView({ y: x.getUTCFullYear(), m: x.getUTCMonth() }); };
  const sel = new Set(picked);
  const custom = Object.keys(vehicle.prices ?? {}).filter((d) => d >= t).length;

  function tap(d: string, e: React.MouseEvent) {
    setDone("");
    if (e.shiftKey && anchor) {
      // A run of dates from the last one tapped, across months if need be.
      const [a, b] = anchor < d ? [anchor, d] : [d, anchor];
      const run = [...daysOf(a, b), b].filter((x) => x >= t);
      setPicked([...new Set([...picked, ...run])].sort());
    } else {
      setPicked(sel.has(d) ? picked.filter((x) => x !== d) : [...picked, d].sort());
    }
    setAnchor(d);
  }

  const pickAll = (list: string[]) => { setPicked([...new Set([...picked, ...list])].sort()); setDone(""); };
  // Friday and Saturday nights, the usual weekend rate.
  const weekends = open.filter((d) => [5, 6].includes(parseDay(d).getUTCDay()));

  function apply(to: number | null) {
    if (!picked.length) return;
    setPrices(vehicle.slug, picked, to);
    setDone(to === null ? `${plural(picked.length, "date")} back to the standard ${gbp(vehicle.pricePerNight)}.` : `${plural(picked.length, "date")} now ${gbp(to)} a night.`);
    setPicked([]);
    setPrice("");
  }
  const amount = Number(price);
  const valid = price !== "" && Number.isFinite(amount) && amount >= 1;
  const bookedPicked = picked.filter((d) => booked.has(d)).length;

  return (
    <div className="form">
      <div className="toolbar" style={{ marginBottom: 0 }}>
        <div className="month-nav">
          <button className="icon-btn" type="button" aria-label="Previous month" onClick={() => move(-1)}><ArrowLeft /></button>
          <b>{monthLabel(view.y, view.m)}</b>
          <button className="icon-btn" type="button" aria-label="Next month" onClick={() => move(1)}><ArrowRight /></button>
        </div>
        <div className="form-actions">
          <button className="btn btn-sm" type="button" onClick={() => pickAll(open)} disabled={!open.length}>Select whole month</button>
          <button className="btn btn-sm" type="button" onClick={() => pickAll(weekends)} disabled={!weekends.length}>Select Fri &amp; Sat nights</button>
          {picked.length > 0 && <button className="link-btn" type="button" onClick={() => { setPicked([]); setAnchor(null); }}>Clear selection</button>}
        </div>
      </div>

      <div className="cal price-cal">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <span key={d} className="dow">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={"x" + i} />)}
        {days.map((d, i) => {
          const p = nightPrice(vehicle, d);
          const own = vehicle.prices?.[d] != null;
          const cls = [own ? (p > vehicle.pricePerNight ? "up" : "down") : "", sel.has(d) ? "picked" : "", booked.has(d) ? "has-booking" : "", d < t ? "past" : "", d === t ? "today" : ""].filter(Boolean).join(" ");
          return (
            <button key={d} type="button" className={cls} disabled={d < t} aria-pressed={sel.has(d)}
              aria-label={`${shortDay(d)}, ${gbp(p)} a night${own ? "" : " (standard)"}${booked.has(d) ? ", booked" : ""}`}
              onClick={(e) => tap(d, e)}>
              <span className="pc-day">{i + 1}</span>
              <span className="pc-price">{gbp(p)}</span>
            </button>
          );
        })}
      </div>
      <p className="legend">
        <span><i /> Standard {gbp(vehicle.pricePerNight)}</span>
        <span><i className="i-up" /> Higher</span>
        <span><i className="i-down" /> Lower</span>
        <span><i className="i-booking" /> Booked night</span>
      </p>

      <div className={"price-bar" + (picked.length ? " is-active" : "")} aria-live="polite">
        {picked.length ? <>
          <p><b>{plural(picked.length, "date")} selected</b><span className="sub">{picked.length > 1 ? `${shortDay(picked[0])} to ${shortDay(picked.at(-1)!)}` : shortDay(picked[0])}</span></p>
          <div className="price-set">
            <label className="money-field" htmlFor="night-price"><span aria-hidden="true">£</span>
              <input id="night-price" className="input" inputMode="numeric" placeholder={String(vehicle.pricePerNight)} aria-label="Price per night in pounds" value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} onKeyDown={(e) => { if (e.key === "Enter" && valid) apply(amount); }} />
            </label>
            <button className="btn btn-primary" type="button" disabled={!valid} onClick={() => apply(amount)}>Set price</button>
            <button className="btn" type="button" onClick={() => apply(null)}>Use standard price</button>
          </div>
          {bookedPicked > 0 && <p className="muted price-note">{plural(bookedPicked, "selected date is", "selected dates are")} already booked. Those bookings keep the price they were booked at.</p>}
        </> : <p className="muted">{done || `Tap a date to select it, or shift-tap to select a run of dates (it can cross months). ${custom ? `${plural(custom, "date")} from today ${custom === 1 ? "has" : "have"} their own price.` : "Every date uses the standard price."}`}</p>}
      </div>
    </div>
  );
}

/** Dates from today with their own price, grouped into runs at the same price, for a quick summary. */
export function priceRuns(v: Vehicle, today = todayISO()) {
  const days = Object.keys(v.prices ?? {}).filter((d) => d >= today).sort();
  const runs: { from: string; to: string; price: number }[] = [];
  for (const d of days) {
    const p = v.prices![d];
    const last = runs.at(-1);
    if (last && last.price === p && addDays(last.to, 1) === d) last.to = d;
    else runs.push({ from: d, to: d, price: p });
  }
  return runs;
}
