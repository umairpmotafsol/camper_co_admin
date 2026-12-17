/* Getting a van ready after a hire. Separate from availability: a dirty van can still be booked;
   this is for the team to see which vans are ready to go out. */

import type { DB, PrepState, Vehicle } from "./types";

/** The jobs on every turnaround. Change the list here; ticked jobs are stored by key. */
export const PREP_ITEMS: { key: string; label: string; group: "Inside" | "Outside & systems" }[] = [
  { key: "bathroom", label: "Bathroom clean", group: "Inside" },
  { key: "cassette", label: "Toilet cassette emptied and cleaned", group: "Inside" },
  { key: "kitchen", label: "Kitchen and hob clean", group: "Inside" },
  { key: "cutlery", label: "Cutlery and crockery clean and counted", group: "Inside" },
  { key: "fridge", label: "Fridge emptied and wiped", group: "Inside" },
  { key: "beds", label: "Beds made with fresh linen", group: "Inside" },
  { key: "floors", label: "Floors vacuumed and mopped", group: "Inside" },
  { key: "cab", label: "Cab area clean", group: "Inside" },
  { key: "windows", label: "Windows clean, inside and out", group: "Inside" },
  { key: "outside", label: "Outside clean", group: "Outside & systems" },
  { key: "water", label: "Fresh water refilled, waste water drained", group: "Outside & systems" },
  { key: "gas", label: "Gas bottle checked", group: "Outside & systems" },
];

/** A van with no prep record has never come back dirty, so it counts as ready. */
export const prepOf = (v: Vehicle): PrepState => v.prep ?? { status: "ready", since: "", done: [] };
export const dirtyVans = (db: DB) => db.vehicles.filter((v) => prepOf(v).status === "dirty");
