"use client";

import { use, useState } from "react";
import { Printer } from "@/components/Icons";
import { Field, PageHead, Reg, useData } from "@/components/ui";
import { saveDamageSheet } from "@/lib/actions";
import { customerOf, vehicleOf } from "@/lib/derive";
import { bytes, longDay, shortDay, todayISO } from "@/lib/format";
import { EXTERIOR_PARTS, INTERIOR_ITEMS } from "@/lib/seed";
import type { Booking, Condition, DamageSheet, ItemCheck } from "@/lib/types";

const FUEL: [DamageSheet["fuel"], string][] = [["full", "Full"], ["three_quarters", "Three quarters"], ["half", "Half"], ["quarter", "Quarter"]];
const CLEAN: [DamageSheet["cleanliness"], string][] = [["good", "Good"], ["fair", "Fair"], ["needs_cleaning", "Needs cleaning"]];

function blank(kind: DamageSheet["kind"], b: Booking, customerName: string, mileage: number): DamageSheet {
  return {
    kind, mileage: String(mileage), fuel: "", cleanliness: "", date: todayISO(),
    exterior: Object.fromEntries(EXTERIOR_PARTS.map((p) => [p.key, { condition: "ok" as Condition, note: "" }])),
    interior: Object.fromEntries(INTERIOR_ITEMS.map((i) => [i.key, { check: "ok" as ItemCheck, note: "" }])),
    photos: [], customerName, checkedBy: "", confirmed: false, savedAt: "",
  };
}

export function DamageSheetView({ params }: { params: Promise<{ ref: string }> }) {
  const ref = decodeURIComponent(use(params).ref);
  const db = useData();
  const b = db.bookings.find((x) => x.reference === ref);
  const c = b && customerOf(db, b.customerId);
  const v = b && vehicleOf(db, b.vanSlug);
  const [kind, setKind] = useState<DamageSheet["kind"]>(b?.damage.collection && !b.damage.return && todayISO() >= b.to ? "return" : "collection");
  const [sheet, setSheet] = useState<DamageSheet | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  if (!b || !c || !v) return <PageHead title="Booking not found" back={{ href: "/bookings", label: "All bookings" }} />;

  const stored = b.damage[kind];
  const s = sheet && sheet.kind === kind ? sheet : stored ?? blank(kind, b, c.fullName, v.mileage);
  const edit = (patch: Partial<DamageSheet>) => { setSheet({ ...s, ...patch }); setSaved(false); };

  function save() {
    const found: string[] = [];
    if (!s.mileage.trim()) found.push("Enter the mileage.");
    if (!s.fuel) found.push("Choose the fuel level.");
    if (!s.cleanliness) found.push("Choose how clean the van is.");
    if (!s.checkedBy.trim()) found.push("Enter who checked the van.");
    if (!s.confirmed) found.push("Tick to confirm the customer has seen the recorded condition.");
    setErrors(found);
    if (found.length) return;
    saveDamageSheet(b!.reference, s);
    setSheet(null);
    setSaved(true);
  }

  const seg = <T extends string>(value: T, options: [T, string][], onPick: (v: T) => void, label: string, tone = false) => (
    <div className={"segment" + (tone ? " cond" : "")} role="group" aria-label={label}>
      {options.map(([val, text]) => <button key={val} type="button" data-v={val} aria-pressed={value === val} onClick={() => onPick(val)}>{text}</button>)}
    </div>
  );

  return (
    <>
      <div className="no-print">
        <PageHead
          back={{ href: `/bookings/${b.reference}`, label: "Back to booking" }}
          title="Damage sheet"
          intro={`${b.reference} · ${c.fullName} · ${v.name}`}
          tags={<>{stored ? <span className="tag ok">Saved {shortDay(stored.savedAt)}</span> : <span className="tag muted">Not done yet</span>}</>}
          actions={<>
            <button className="btn" type="button" onClick={() => window.print()}><Printer /> Print sheet</button>
            <button className="btn btn-primary" type="button" onClick={save}>Save damage sheet</button>
          </>}
        />
      </div>

      <div className="stack paper-like">
        <section className="panel sticker form" aria-labelledby="hire-title">
          <div className="panel-head">
            <h2 id="hire-title">{kind === "collection" ? "Collection check" : "Return check"}</h2>
            <p><Reg value={v.registration} /> {shortDay(b.from)} → {shortDay(b.to)}</p>
          </div>
          <div className="no-print">{seg(kind, [["collection", "Collection check"], ["return", "Return check"]], (k) => { setKind(k); setErrors([]); setSaved(false); }, "Which check")}</div>
          <div className="form-grid">
            <Field id="mileage" label={kind === "collection" ? "Mileage out" : "Mileage in"}>
              <input id="mileage" className="input" inputMode="numeric" value={s.mileage} onChange={(e) => edit({ mileage: e.target.value.replace(/\D/g, "") })} />
            </Field>
            <Field id="date" label="Inspection date"><input id="date" className="input" type="date" value={s.date} onChange={(e) => edit({ date: e.target.value })} /></Field>
            <div className="field"><span className="label">Fuel level</span>{seg(s.fuel, FUEL, (fuel) => edit({ fuel }), "Fuel level")}</div>
            <div className="field"><span className="label">Cleanliness</span>{seg(s.cleanliness, CLEAN, (cleanliness) => edit({ cleanliness }), "Cleanliness")}</div>
          </div>
        </section>

        <section className="panel sticker" aria-labelledby="ext-title">
          <div className="panel-head"><h2 id="ext-title">Walk around the van</h2><p>Work clockwise from the front.</p></div>
          <ul className="checks">
            {EXTERIOR_PARTS.map((p) => {
              const e = s.exterior[p.key];
              return (
                <li key={p.key} style={{ gridTemplateColumns: "1fr auto" }}>
                  <span><b>{p.label}</b><span className="sub">{p.hint}</span></span>
                  {seg(e.condition, [["ok", "OK"], ["minor", "Minor"], ["major", "Major"]], (condition) => edit({ exterior: { ...s.exterior, [p.key]: { ...e, condition } } }), p.label, true)}
                  {e.condition !== "ok" && (
                    <input className="input" style={{ gridColumn: "1 / -1" }} aria-label={`Describe the damage: ${p.label}`} placeholder="Where and what, e.g. 5cm scratch above rear wheel" value={e.note} onChange={(ev) => edit({ exterior: { ...s.exterior, [p.key]: { ...e, note: ev.target.value } } })} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel sticker" aria-labelledby="int-title">
          <div className="panel-head"><h2 id="int-title">Inside the van</h2><p>Check every item works and is present.</p></div>
          <ul className="checks">
            {INTERIOR_ITEMS.map((i) => {
              const e = s.interior[i.key];
              return (
                <li key={i.key} style={{ gridTemplateColumns: "1fr auto" }}>
                  <b>{i.label}</b>
                  {seg(e.check, [["ok", "OK"], ["attention", "Needs attention"]], (check) => edit({ interior: { ...s.interior, [i.key]: { ...e, check } } }), i.label, true)}
                  {e.check === "attention" && (
                    <input className="input" style={{ gridColumn: "1 / -1" }} aria-label={`What needs attention: ${i.label}`} value={e.note} onChange={(ev) => edit({ interior: { ...s.interior, [i.key]: { ...e, note: ev.target.value } } })} />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel sticker" aria-labelledby="ph-title">
          <div className="panel-head"><h2 id="ph-title">Photos</h2><p>Photograph any damage and the mileage display. {s.photos.length} attached.</p></div>
          {s.photos.length > 0 && (
            <ul className="rows">
              {s.photos.map((p, i) => (
                <li key={i}><span>{p.name} <span className="sub">{bytes(p.size)}</span></span>
                  <button className="link-btn no-print" type="button" onClick={() => edit({ photos: s.photos.filter((_, j) => j !== i) })}>Remove</button></li>
              ))}
            </ul>
          )}
          <label className="btn btn-sm no-print" style={{ marginTop: 10 }}>
            Add photos
            <input className="visually-hidden" type="file" accept="image/*" multiple onChange={(e) => { const files = [...(e.target.files ?? [])]; edit({ photos: [...s.photos, ...files.map((f) => ({ name: f.name, size: f.size }))] }); e.target.value = ""; }} />
          </label>
        </section>

        <section className="panel sticker form" aria-labelledby="sign-title">
          <h2 id="sign-title">Sign off</h2>
          <div className="form-grid">
            <Field id="custName" label="Customer name"><input id="custName" className="input" value={s.customerName} onChange={(e) => edit({ customerName: e.target.value })} /></Field>
            <Field id="checkedBy" label="Checked by"><input id="checkedBy" className="input" value={s.checkedBy} onChange={(e) => edit({ checkedBy: e.target.value })} /></Field>
          </div>
          <label className="check"><input type="checkbox" checked={s.confirmed} onChange={(e) => edit({ confirmed: e.target.checked })} /> The customer has seen the recorded damage and signed to accept the condition of the vehicle.</label>
          {errors.length > 0 && <ul className="form-error" role="alert" style={{ margin: 0, paddingLeft: 18 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          <div className="form-actions no-print">
            <button className="btn btn-primary" type="button" onClick={save}>Save damage sheet</button>
            {saved && <span className="saved" role="status">Saved {longDay(todayISO())}</span>}
          </div>
        </section>
      </div>
    </>
  );
}
