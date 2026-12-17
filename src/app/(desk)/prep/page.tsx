"use client";

import Link from "next/link";
import { Figs, PageHead, Reg, useData } from "@/components/ui";
import { markDirty } from "@/lib/actions";
import { customerOf, stage } from "@/lib/derive";
import { nightsBetween, plainDay, plural, shortDay, todayISO } from "@/lib/format";
import { PREP_ITEMS, prepOf } from "@/lib/prep";
import type { DB, Vehicle } from "@/lib/types";

/** When the van next goes out, and how soon. */
function nextOut(db: DB, v: Vehicle, today: string) {
  const b = db.bookings.filter((x) => x.vanSlug === v.slug && x.status === "confirmed" && x.from >= today && stage(x, today) === "upcoming").sort((a, c) => a.from.localeCompare(c.from))[0];
  return b ? { b, days: nightsBetween(today, b.from) } : null;
}

/** Vans back from a hire, and their clean. Doesn't change availability. */
export default function PrepPage() {
  const db = useData();
  const t = todayISO();
  const dirty = db.vehicles.filter((v) => prepOf(v).status === "dirty")
    .sort((a, b) => (nextOut(db, a, t)?.b.from ?? "9999").localeCompare(nextOut(db, b, t)?.b.from ?? "9999"));
  const ready = db.vehicles.filter((v) => prepOf(v).status === "ready").sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHead title="Prep" intro="Vans back from a hire come here as dirty. Open one and tick off each job; when they're all done it moves to ready. This is only for the team: it doesn't change availability." />
      <Figs items={[
        { label: "Dirty", value: dirty.length, note: dirty.length ? "Waiting to be cleaned" : "Nothing waiting" },
        { label: "Ready", value: ready.length, note: "Clean and ready to go" },
        { label: "Going out soonest", value: dirty.length && nextOut(db, dirty[0], t) ? shortDay(nextOut(db, dirty[0], t)!.b.from) : "—", note: dirty.length && nextOut(db, dirty[0], t) ? `${dirty[0].name} still needs prep` : "No dirty van has a hire booked" },
      ]} />

      <h2 className="section-title">Dirty</h2>
      {dirty.length ? (
        <div className="grid-3">
          {dirty.map((v) => {
            const p = prepOf(v);
            const n = nextOut(db, v, t);
            const back = p.reference ? db.bookings.find((b) => b.reference === p.reference) : undefined;
            return (
              <Link key={v.slug} href={`/prep/${v.slug}`} className="veh-card sticker prep-card">
                <div className="veh-img">
                  {/* eslint-disable-next-line @next/next/no-img-element -- photos can be uploaded data URLs */}
                  {v.photo ? <img src={v.photo} alt="" /> : null}
                  <span className="tag bad">Dirty</span>
                </div>
                <div className="veh-body">
                  <p><Reg value={v.registration} /></p>
                  <h3>{v.name}</h3>
                  <p className="veh-meta">{back ? `Back from ${back.reference} · ${customerOf(db, back.customerId)?.fullName}` : "Marked dirty by hand"}{p.since ? ` · ${shortDay(p.since.slice(0, 10))}` : ""}</p>
                  <div className="prep-progress" aria-label={`${p.done.length} of ${PREP_ITEMS.length} jobs done`}>
                    <span className="bar"><span style={{ width: `${(p.done.length / PREP_ITEMS.length) * 100}%` }} /></span>
                    <b>{p.done.length} of {PREP_ITEMS.length}</b>
                  </div>
                  <p className={"veh-meta" + (n && n.days <= 2 ? " urgent" : "")}>{n ? `Next out ${shortDay(n.b.from)}${n.days === 0 ? ", today" : n.days === 1 ? ", tomorrow" : `, in ${plural(n.days, "day")}`}` : "No hire booked"}</p>
                  <span className="btn btn-sm btn-primary prep-open">{p.done.length ? "Carry on" : "Start prep"}</span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : <p className="notice ok">Every van is clean and ready.</p>}

      <h2 className="section-title">Ready</h2>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Vehicle</th><th>Ready since</th><th>Next out</th><th className="r"><span className="visually-hidden">Actions</span></th></tr></thead>
          <tbody>
            {ready.map((v) => {
              const p = prepOf(v);
              const n = nextOut(db, v, t);
              return (
                <tr key={v.slug}>
                  <td><b>{v.name}</b><span className="sub"><Reg value={v.registration} /></span></td>
                  <td>{p.readyAt ? plainDay(p.readyAt.slice(0, 10)) : <span className="sub">No prep recorded yet</span>}</td>
                  <td>{n ? shortDay(n.b.from) : <span className="sub">No hire booked</span>}</td>
                  <td className="r"><button className="link-btn" type="button" onClick={() => markDirty(v.slug)}>Mark as dirty</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
