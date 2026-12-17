"use client";

import { useState } from "react";
import type { VehicleFields } from "@/lib/actions";
import { gbp } from "@/lib/format";
import { Field } from "./ui";

const MAX_PHOTO = 1.5 * 1024 * 1024;

export const EMPTY_VEHICLE: VehicleFields = {
  name: "", registration: "", category: "Campervan", status: "available", berths: 2, seats: 2, transmission: "Manual", fuel: "Diesel",
  mileage: 0, nextService: "", pricePerNight: 0, deposit: 500, summary: "", description: "", photo: "",
};

/** Details, pricing, website text and photo for one van. `onHire` shows the automatic status. */
export function VehicleForm({ initial, onHire, submitLabel, onSubmit, onDiscard, extra, aside }: {
  initial: VehicleFields; onHire?: boolean; submitLabel: string; onSubmit: (v: VehicleFields) => void; onDiscard?: () => void; extra?: React.ReactNode; aside?: React.ReactNode;
}) {
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof VehicleFields>(k: K, value: VehicleFields[K]) => { setV({ ...v, [k]: value }); setSaved(false); };
  const num = (k: "berths" | "seats" | "mileage" | "pricePerNight" | "deposit") => (e: React.ChangeEvent<HTMLInputElement>) => set(k, Number(e.target.value.replace(/\D/g, "")) || 0);

  function pickPhoto(file?: File) {
    if (!file) return;
    if (file.size > MAX_PHOTO) return setErrors({ ...errors, photo: "Choose a photo under 1.5 MB." });
    const r = new FileReader();
    r.onload = () => { set("photo", String(r.result)); setErrors((all) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== "photo"))); };
    r.readAsDataURL(file);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (!v.name.trim()) found.name = "Enter the van's name.";
    if (!v.registration.trim()) found.registration = "Enter the registration.";
    if (v.berths < 1) found.berths = "Enter how many it sleeps.";
    if (v.seats < 1) found.seats = "Enter the number of seat belts.";
    if (v.pricePerNight < 1) found.pricePerNight = "Enter the nightly price.";
    if (!v.summary.trim()) found.summary = "Write a one-line summary for the website.";
    setErrors(found);
    if (Object.keys(found).length) return;
    onSubmit({ ...v, name: v.name.trim(), registration: v.registration.trim().toUpperCase() });
    setSaved(true);
  }

  const seg = <T extends string>(value: T, options: [T, string][], onPick: (x: T) => void, label: string) => (
    <div className="segment" role="group" aria-label={label}>
      {options.map(([val, text]) => <button key={val} type="button" aria-pressed={value === val} onClick={() => onPick(val)}>{text}</button>)}
    </div>
  );

  return (
    <form className="cols" onSubmit={submit} noValidate>
      <div className="stack">
        <section className="panel sticker form" aria-labelledby="vd-title">
          <h2 id="vd-title">Vehicle details</h2>
          <div className="form-grid">
            <Field id="name" label="Name" error={errors.name}><input id="name" className="input" value={v.name} onChange={(e) => set("name", e.target.value)} /></Field>
            <Field id="registration" label="Registration" error={errors.registration}><input id="registration" className="input" value={v.registration} onChange={(e) => set("registration", e.target.value.toUpperCase())} /></Field>
            <div className="field"><span className="label">Type</span>{seg(v.category, [["Campervan", "Campervan"], ["Motorhome", "Motorhome"]], (x) => set("category", x), "Type")}</div>
            <div className="field">
              <span className="label">Current status</span>
              {onHire ? <p><span className="tag dark">On hire</span> <span className="muted">Set automatically while a hire is out.</span></p>
                : seg(v.status === "on_hire" ? "available" : v.status, [["available", "Available"], ["in_prep", "In prep"], ["off_road", "Off road"]], (x) => set("status", x), "Current status")}
            </div>
            <Field id="berths" label="Sleeps" error={errors.berths}><input id="berths" className="input" inputMode="numeric" value={v.berths || ""} onChange={num("berths")} /></Field>
            <Field id="seats" label="Seat belts" error={errors.seats}><input id="seats" className="input" inputMode="numeric" value={v.seats || ""} onChange={num("seats")} /></Field>
            <div className="field"><span className="label">Transmission</span>{seg(v.transmission, [["Manual", "Manual"], ["Automatic", "Automatic"]], (x) => set("transmission", x), "Transmission")}</div>
            <Field id="fuel" label="Fuel"><input id="fuel" className="input" value={v.fuel} onChange={(e) => set("fuel", e.target.value)} /></Field>
            <Field id="mileage" label="Mileage"><input id="mileage" className="input" inputMode="numeric" value={v.mileage || ""} onChange={num("mileage")} /></Field>
            <Field id="nextService" label="Next service"><input id="nextService" className="input" type="date" value={v.nextService} onChange={(e) => set("nextService", e.target.value)} /></Field>
          </div>
        </section>

        <section className="panel sticker form" aria-labelledby="vp-title">
          <h2 id="vp-title">Pricing</h2>
          <div className="form-grid">
            <Field id="price" label="Standard price per night (£)" error={errors.pricePerNight} help={v.pricePerNight ? `The standard ${gbp(v.pricePerNight)} a night, used on any date without its own price under Prices by date. Existing bookings keep their price.` : undefined}>
              <input id="price" className="input" inputMode="numeric" value={v.pricePerNight || ""} onChange={num("pricePerNight")} />
            </Field>
            <Field id="deposit" label="Security deposit (£)" help="Refundable, taken at collection."><input id="deposit" className="input" inputMode="numeric" value={v.deposit || ""} onChange={num("deposit")} /></Field>
          </div>
        </section>

        <section className="panel sticker form" aria-labelledby="vw-title">
          <h2 id="vw-title">Website description</h2>
          <Field id="summary" label="Short summary" error={errors.summary} help="One line, shown on the fleet cards."><input id="summary" className="input" value={v.summary} onChange={(e) => set("summary", e.target.value)} /></Field>
          <Field id="description" label="Full description" help="Leave a blank line between paragraphs."><textarea id="description" className="textarea" style={{ minHeight: 200 }} value={v.description} onChange={(e) => set("description", e.target.value)} /></Field>
        </section>
        {extra}
      </div>

      <div className="stack">
        <section className="panel sticker form" aria-labelledby="ph-title">
          <h2 id="ph-title">Vehicle photo</h2>
          <p className="muted">The first image customers see on the website.</p>
          <div className="photo-edit">
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photos are data URLs */}
            {v.photo ? <img src={v.photo} alt={`${v.name || "Vehicle"} photo`} /> : <span className="muted">No photo yet.</span>}
            <label className="btn btn-sm">
              {v.photo ? "Replace photo" : "Add photo"}
              <input className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          </div>
          {errors.photo && <p className="field-error" role="alert">{errors.photo}</p>}
        </section>
        <section className="panel sticker form">
          {Object.keys(errors).length > 0 && <p className="form-error" role="alert">Some fields need another look.</p>}
          <div className="form-actions">
            <button className="btn btn-primary" type="submit">{submitLabel}</button>
            {onDiscard && <button className="btn" type="button" onClick={() => { setV(initial); setErrors({}); onDiscard(); }}>Discard</button>}
            {saved && <span className="saved" role="status">Saved</span>}
          </div>
        </section>
        {aside}
      </div>
    </form>
  );
}
