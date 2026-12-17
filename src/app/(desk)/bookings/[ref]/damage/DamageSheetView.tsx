"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { use, useState } from "react";
import { Printer } from "@/components/Icons";
import { SignaturePad } from "@/components/SignaturePad";
import { Field, PageHead, Reg, useData } from "@/components/ui";
import { saveDamageSheet, voidDamageSignature } from "@/lib/actions";
import { customerOf, paperworkNote, vehicleOf, refundPending } from "@/lib/derive";
import { bytes, longDay, shortDay, todayISO } from "@/lib/format";
import { shrinkImage } from "@/lib/image";
import { PHOTO_ANGLES } from "@/lib/inspection";
import { EXTERIOR_PARTS, INTERIOR_ITEMS } from "@/lib/seed";
import type { Booking, Condition, DamageSheet, ItemCheck } from "@/lib/types";

const time = (iso: string) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const localDay = (iso: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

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

/** The out sheet (?sheet=out) and the in sheet (?sheet=in) are separate pages; each starts fresh. */
export function DamageSheetView({ params }: { params: Promise<{ ref: string }> }) {
  const ref = decodeURIComponent(use(params).ref);
  const db = useData();
  const b = db.bookings.find((x) => x.reference === ref);
  const asked = useSearchParams().get("sheet");
  const kind: DamageSheet["kind"] = asked === "in" ? "return" : asked === "out" ? "collection" : b?.damage.collection && !b.damage.return && todayISO() >= b.to ? "return" : "collection";
  return <SheetPage key={kind} reference={ref} kind={kind} />;
}

function SheetPage({ reference: ref, kind }: { reference: string; kind: DamageSheet["kind"] }) {
  const db = useData();
  const b = db.bookings.find((x) => x.reference === ref);
  const c = b && customerOf(db, b.customerId);
  const v = b && vehicleOf(db, b.vanSlug);
  const [sheet, setSheet] = useState<DamageSheet | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [pad, setPad] = useState<string | null>(null);
  const [padKey, setPadKey] = useState(0);

  if (!b || !c || !v) return <PageHead title="Booking not found" back={{ href: "/bookings", label: "All bookings" }} />;

  const stored = b.damage[kind];
  const s = sheet && sheet.kind === kind ? sheet : stored ?? blank(kind, b, c.fullName, v.mileage);
  const edit = (patch: Partial<DamageSheet>) => { setSheet({ ...s, ...patch }); setSaved(false); };

  const signedSheet = !!stored?.signature;
  const locked = !!stored?.confirmed;

  function problems() {
    const found: string[] = [];
    if (!s.mileage.trim()) found.push("Enter the mileage.");
    if (!s.fuel) found.push("Choose the fuel level.");
    if (!s.cleanliness) found.push("Choose how clean the van is.");
    if (!s.checkedBy.trim()) found.push("Enter who checked the van.");
    return found;
  }

  /** Save progress during the walk-around, before the customer signs. */
  function save() {
    const found = problems();
    setErrors(found);
    if (found.length) return;
    try { saveDamageSheet(b!.reference, s); } catch (err) { setErrors([(err as Error).message]); return; }
    setSheet(null);
    setSaved(true);
  }

  /** The customer has signed on the pad: save the sheet with their signature. */
  function sign() {
    const found = problems();
    if (!s.customerName.trim()) found.push("Enter the customer's name.");
    if (!accepted) found.push("The customer needs to tick to accept the recorded condition.");
    if (!pad) found.push("The customer needs to sign on the pad.");
    setErrors(found);
    if (found.length) return;
    try {
      saveDamageSheet(b!.reference, { ...s, confirmed: true, signature: { name: s.customerName.trim(), image: pad!, signedAt: new Date().toISOString() } });
    } catch (err) { setErrors([(err as Error).message]); return; }
    setSheet(null);
    setAccepted(false);
    setPad(null);
    setSaved(true);
  }

  function unsign() {
    if (!confirm("Cancel the customer's signature? You can then correct the sheet and they sign again.")) return;
    voidDamageSignature(b!.reference, kind);
    setPadKey((n) => n + 1);
    setSaved(false);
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
          title={kind === "collection" ? "Out sheet" : "In sheet"}
          intro={`${b.reference} · ${c.fullName} · ${v.name}`}
          tags={<>{!stored ? <span className="tag muted">Not done yet</span> : stored.signature ? <span className="tag ok">Signed {localDay(stored.signature.signedAt)}</span> : stored.confirmed ? <span className="tag ok">Signed on paper</span> : <span className="tag warn">Saved, not signed</span>}</>}
          actions={<>
            <button className="btn" type="button" onClick={() => window.print()}><Printer /> Print sheet</button>
            {!locked && <button className="btn" type="button" onClick={save}>Save progress</button>}
            {!locked && <a className="btn btn-primary" href="#sign-title">Customer signs</a>}
            {kind === "return" && b.damage.collection && b.damage.return && <Link className="btn btn-primary" href={`/bookings/${b.reference}/report`}>Compare &amp; charge</Link>}
          </>}
        />
      </div>

      <div className="stack paper-like">
        {locked && <p className="notice ok no-print">This sheet is signed, so it can&apos;t be changed. {signedSheet ? paperworkNote(b, kind, c.email) : ""}</p>}
        {kind === "return" && refundPending(b) && <p className="notice no-print">The deposit is now <b>refund pending</b>. <Link href={`/bookings/${b.reference}/report`}>Compare the out and in sheets and settle it</Link>.</p>}
        <section className="panel sticker form" aria-labelledby="hire-title">
          <div className="panel-head">
            <h2 id="hire-title">{kind === "collection" ? "Vehicle going out" : "Vehicle coming in"}</h2>
            <p><Reg value={v.registration} /> {shortDay(b.from)} → {shortDay(b.to)}</p>
          </div>
          <p className="no-print sheet-switch">{kind === "collection"
            ? <>This is the <b>out sheet</b>, done when the van goes out. <Link href={`/bookings/${b.reference}/damage?sheet=in`}>Open the in sheet</Link>{b.damage.return ? " (done)" : ""}</>
            : <>This is the <b>in sheet</b>, done when the van comes back. <Link href={`/bookings/${b.reference}/damage?sheet=out`}>Open the out sheet</Link>{b.damage.collection ? " (done)" : " (not done yet)"}</>}</p>
          <fieldset className="lock" disabled={locked}>
          <div className="form-grid">
            <Field id="mileage" label={kind === "collection" ? "Mileage out" : "Mileage in"}>
              <input id="mileage" className="input" inputMode="numeric" value={s.mileage} onChange={(e) => edit({ mileage: e.target.value.replace(/\D/g, "") })} />
            </Field>
            <Field id="date" label="Inspection date"><input id="date" className="input" type="date" value={s.date} onChange={(e) => edit({ date: e.target.value })} /></Field>
            <div className="field"><span className="label">Fuel level</span>{seg(s.fuel, FUEL, (fuel) => edit({ fuel }), "Fuel level")}</div>
            <div className="field"><span className="label">Cleanliness</span>{seg(s.cleanliness, CLEAN, (cleanliness) => edit({ cleanliness }), "Cleanliness")}</div>
          </div>
          </fieldset>
        </section>
        <fieldset className="lock stack" disabled={locked}>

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
          <div className="panel-head">
            <h2 id="ph-title">Photos</h2>
            <p>{Object.keys(s.shots ?? {}).length} of {PHOTO_ANGLES.length} angles. {kind === "return" ? "Match each out photo, so the AI check can compare them." : "The same angles are taken when the van comes in."}</p>
          </div>
          <div className="shots">
            {PHOTO_ANGLES.map((a) => {
              const shot = s.shots?.[a.key];
              const before = kind === "return" ? b.damage.collection?.shots?.[a.key] : undefined;
              return (
                <figure key={a.key} className={"shot" + (shot ? " has-photo" : "")}>
                  {shot
                    // eslint-disable-next-line @next/next/no-img-element -- shrunk data URLs taken on this device
                    ? <img src={shot.image} alt={`${a.label}, ${kind === "collection" ? "out" : "in"}`} />
                    : <span className="shot-empty" aria-hidden="true">{before
                      // eslint-disable-next-line @next/next/no-img-element -- the out photo, as a guide to the angle
                      ? <img className="shot-guide" src={before.image} alt="" /> : null}<b>+</b></span>}
                  <figcaption><b>{a.label}</b><span>{shot ? "Taken" : a.hint}</span></figcaption>
                  <span className="shot-actions no-print">
                    <label className="link-btn">
                      {shot ? "Replace" : "Add photo"}
                      <input className="visually-hidden" type="file" accept="image/*" capture="environment" aria-label={`${shot ? "Replace" : "Add"} photo: ${a.label}`}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (!f) return;
                          const image = await shrinkImage(f);
                          edit({ shots: { ...(s.shots ?? {}), [a.key]: { image, name: f.name, takenAt: new Date().toISOString() } } });
                        }} />
                    </label>
                    {shot && <button className="link-btn" type="button" onClick={() => { const { [a.key]: _gone, ...rest } = s.shots ?? {}; void _gone; edit({ shots: rest }); }}>Remove</button>}
                  </span>
                </figure>
              );
            })}
          </div>
          <h3 className="aside-sub">Other photos</h3>
          <p className="muted" style={{ fontSize: ".88rem" }}>Close-ups of any damage. {s.photos.length} attached.</p>
          {s.photos.length > 0 && (
            <ul className="rows">
              {s.photos.map((p, i) => (
                <li key={i}><span>{p.name} <span className="sub">{bytes(p.size)}</span></span>
                  <button className="link-btn no-print" type="button" onClick={() => edit({ photos: s.photos.filter((_, j) => j !== i) })}>Remove</button></li>
              ))}
            </ul>
          )}
          <label className="btn btn-sm no-print" style={{ marginTop: 10 }}>
            Add close-ups
            <input className="visually-hidden" type="file" accept="image/*" multiple onChange={(e) => { const files = [...(e.target.files ?? [])]; edit({ photos: [...s.photos, ...files.map((f) => ({ name: f.name, size: f.size }))] }); e.target.value = ""; }} />
          </label>
        </section>

        </fieldset>

        <section className="panel sticker form" aria-labelledby="sign-title">
          <h2 id="sign-title">Customer sign-off</h2>
          {stored?.signature ? (
            <div className="sign">
              <div className="sig-block">
                {/* A data URL drawn on the pad, so next/image has nothing to optimise. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="sig-img" src={stored.signature.image} alt={`Signature of ${stored.signature.name}`} />
                <p>Customer: {stored.signature.name} · {localDay(stored.signature.signedAt)} at {time(stored.signature.signedAt)}</p>
              </div>
              <div className="sig-block"><p className="sig-staff">{stored.checkedBy}</p><p>Checked by, for The Camper Co</p></div>
            </div>
          ) : locked ? (
            <p>Signed on paper by {stored?.customerName}. Checked by {stored?.checkedBy}.</p>
          ) : <>
            <label className="check"><input type="checkbox" checked={accepted} onChange={(e) => { setAccepted(e.target.checked); setErrors((x) => x.filter((m) => !m.includes("tick"))); }} /> I, {s.customerName || "the customer"}, have seen the condition recorded on this sheet and accept it.</label>
            <div className="sign sign-live-grid">
              <div className="sig-block">
                <SignaturePad key={`${kind}-${padKey}`} id="damage-signature" label={`Signing pad for ${s.customerName || "the customer"}`} onChange={(img) => { setPad(img); if (img) setErrors((x) => x.filter((m) => !m.includes("pad"))); }} />
                <input id="custName" className="input" aria-label="Customer name" placeholder="Customer's full name" value={s.customerName} onChange={(e) => edit({ customerName: e.target.value })} />
              </div>
              <div className="sig-block">
                <Field id="checkedBy" label="Checked by"><input id="checkedBy" className="input" value={s.checkedBy} onChange={(e) => edit({ checkedBy: e.target.value })} /></Field>
              </div>
            </div>
          </>}
          {errors.length > 0 && <ul className="form-error" role="alert" style={{ margin: 0, paddingLeft: 18 }}>{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          <div className="form-actions no-print">
            {!locked && <button className="btn btn-primary" type="button" onClick={sign}>Done, save signature</button>}
            {signedSheet && <button className="link-btn" type="button" onClick={unsign}>Cancel signature and edit</button>}
            {saved && <span className="saved" role="status">{signedSheet ? "Signed and saved" : `Saved ${longDay(todayISO())}`}</span>}
          </div>
          {!locked && <p className="muted no-print">{paperworkNote(b, kind, c.email)}</p>}
        </section>
      </div>
    </>
  );
}
