/* Out sheet against in sheet: the photo angles both sheets share, what changed during the hire,
   suggested charges, and the stand-in for the AI photo check. */

import { EXTERIOR_PARTS, INTERIOR_ITEMS } from "./seed";
import type { Charge, Condition, DamageSheet, Finding } from "./types";

/** The same angles on both sheets, so every out photo has an in photo to compare with. */
export const PHOTO_ANGLES: { key: string; label: string; hint: string }[] = [
  { key: "front", label: "Front", hint: "Straight on, whole front in shot" },
  { key: "front_left", label: "Front left corner", hint: "From about 45°" },
  { key: "nearside", label: "Left side", hint: "Whole side, habitation door" },
  { key: "rear_left", label: "Rear left corner", hint: "From about 45°" },
  { key: "rear", label: "Rear", hint: "Doors, bumper, lights" },
  { key: "rear_right", label: "Rear right corner", hint: "From about 45°" },
  { key: "offside", label: "Right side", hint: "Whole side, sliding door" },
  { key: "front_right", label: "Front right corner", hint: "From about 45°" },
  { key: "windscreen", label: "Windscreen", hint: "Close enough to see chips" },
  { key: "roof", label: "Roof", hint: "From the step ladder" },
  { key: "interior", label: "Living area", hint: "Seats, table, kitchen" },
  { key: "dashboard", label: "Dashboard", hint: "Mileage and fuel gauge readable" },
];
export const ANGLE_LABEL = Object.fromEntries(PHOTO_ANGLES.map((a) => [a.key, a.label]));

/** Which photo shows each walk-around panel, so a finding can point at its pair. */
const PART_ANGLE: Record<string, string> = {
  front: "front", bonnet: "front", windscreen: "windscreen", roof: "roof",
  nearside: "nearside", offside: "offside", rear: "rear", wheels: "front_left",
};

const RANK: Record<Condition, number> = { ok: 0, minor: 1, major: 2 };
export const FUEL_LABEL: Record<DamageSheet["fuel"], string> = { full: "Full", three_quarters: "Three quarters", half: "Half", quarter: "Quarter", "": "Not recorded" };
const FUEL_QUARTERS: Record<DamageSheet["fuel"], number> = { full: 4, three_quarters: 3, half: 2, quarter: 1, "": 4 };
export const CLEAN_LABEL: Record<DamageSheet["cleanliness"], string> = { good: "Good", fair: "Fair", needs_cleaning: "Needs cleaning", "": "Not recorded" };

/** What to charge, as a starting point the team can change. */
export const RATES = { minor: 85, major: 350, interior: 60, fuelQuarter: 25, cleaning: 60 };

export type Change = { key: string; area: string; out: string; outNote: string; in: string; inNote: string; worse: boolean; better: boolean; angle?: string };

/** Every walk-around panel and interior item, out against in. */
export function changes(out: DamageSheet, back: DamageSheet): Change[] {
  const ext = EXTERIOR_PARTS.map((p) => {
    const o = out.exterior[p.key], i = back.exterior[p.key];
    return { key: p.key, area: p.label, out: o?.condition ?? "ok", outNote: o?.note ?? "", in: i?.condition ?? "ok", inNote: i?.note ?? "",
      worse: RANK[i?.condition ?? "ok"] > RANK[o?.condition ?? "ok"], better: RANK[i?.condition ?? "ok"] < RANK[o?.condition ?? "ok"], angle: PART_ANGLE[p.key] };
  });
  const int = INTERIOR_ITEMS.map((it) => {
    const o = out.interior[it.key], i = back.interior[it.key];
    return { key: it.key, area: it.label, out: o?.check ?? "ok", outNote: o?.note ?? "", in: i?.check ?? "ok", inNote: i?.note ?? "",
      worse: i?.check === "attention" && o?.check !== "attention", better: o?.check === "attention" && i?.check !== "attention", angle: "interior" };
  });
  return [...ext, ...int];
}

/** Charges the sheets themselves point to: fuel not topped up, and a van returned dirty. */
export function sheetCharges(out: DamageSheet, back: DamageSheet): Omit<Charge, "id">[] {
  const list: Omit<Charge, "id">[] = [];
  const short = FUEL_QUARTERS[out.fuel] - FUEL_QUARTERS[back.fuel];
  if (short > 0) list.push({ label: `Fuel top-up, ${short} quarter${short > 1 ? "s" : ""} of a tank short`, amount: short * RATES.fuelQuarter, source: "sheet" });
  if (back.cleanliness === "needs_cleaning") list.push({ label: "Extra cleaning", amount: RATES.cleaning, source: "sheet" });
  return list;
}

export const photoPairs = (out?: DamageSheet, back?: DamageSheet) =>
  PHOTO_ANGLES.filter((a) => out?.shots?.[a.key] && back?.shots?.[a.key]).length;

/** Stand-in for the AI photo check until the backend runs it. The real check sends each out/in photo
    pair to the model and gets findings back in this shape. Here, findings come from what the in sheet
    recorded as worse than the out sheet, so the review screen can be tried end to end. */
export function sampleAiCheck(out: DamageSheet, back: DamageSheet): Finding[] {
  return changes(out, back).filter((c) => c.worse).map((c, n) => {
    const interior = c.angle === "interior";
    const severity: Finding["severity"] = c.in === "major" ? "major" : "minor";
    return {
      id: `f${n + 1}`,
      area: c.area,
      angle: c.angle,
      title: c.inNote || (interior ? "Needs attention since collection" : `${severity === "major" ? "Major" : "Minor"} damage not in the out photos`),
      severity,
      confidence: severity === "major" ? 0.94 : interior ? 0.71 : 0.86,
      suggested: interior ? RATES.interior : RATES[severity],
      state: "new",
    };
  });
}
