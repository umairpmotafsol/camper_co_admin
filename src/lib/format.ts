/* Dates are ISO days handled at UTC noon so daylight saving never moves a day. */

const DAY = 864e5;
export const parseDay = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z");
export const isoOf = (d: Date) => d.toISOString().slice(0, 10);

export function todayISO() {
  const t = new Date();
  return isoOf(new Date(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate(), 12)));
}
export function addDays(iso: string, n: number) {
  const d = parseDay(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return isoOf(d);
}
export const nightsBetween = (from: string, to: string) => Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / DAY);
export function daysOf(from: string, to: string) {
  const out: string[] = [];
  for (let d = from; d < to; d = addDays(d, 1)) out.push(d);
  return out;
}
export const nowISO = () => new Date().toISOString();

const f = (o: Intl.DateTimeFormatOptions) => (iso: string) =>
  iso ? new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(parseDay(iso)) : "—";

/** Sat 5 Dec */
export const shortDay = f({ weekday: "short", day: "numeric", month: "short" });
/** Sat, 5 Dec 2026 */
export const dayYear = f({ weekday: "short", day: "numeric", month: "short", year: "numeric" });
/** Saturday, 5 December 2026 */
export const longDay = f({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
/** 5 Dec 2026 */
export const plainDay = f({ day: "numeric", month: "short", year: "numeric" });
export const monthLabel = (y: number, m: number) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m, 1, 12)));

export const gbp = (n: number) => (n < 0 ? "−" : "") + "£" + Math.abs(n).toLocaleString("en-GB");
export const miles = (n: number) => n.toLocaleString("en-GB") + " mi";
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
export const bytes = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? "";

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
