"use client";

import Link from "next/link";
import { use } from "react";
import { Check } from "@/components/Icons";
import { PageHead, Reg, useData } from "@/components/ui";
import { markDirty, tickAllPrep, togglePrep } from "@/lib/actions";
import { plainDay } from "@/lib/format";
import { PREP_ITEMS, prepOf } from "@/lib/prep";

/** One van's turnaround: tick each job. When every job is ticked the van is ready. */
export function PrepChecklist({ params }: { params: Promise<{ slug: string }> }) {
  const slug = use(params).slug;
  const db = useData();
  const v = db.vehicles.find((x) => x.slug === slug);
  if (!v) return <PageHead title="Vehicle not found" back={{ href: "/prep", label: "Prep" }} />;
  const p = prepOf(v);
  const ready = p.status === "ready";
  const done = new Set(p.done);
  const groups = [...new Set(PREP_ITEMS.map((i) => i.group))];

  return (
    <>
      <PageHead
        back={{ href: "/prep", label: "Prep" }}
        title={`Prep ${v.name}`}
        intro={p.reference ? `Back from ${p.reference}` : "Turnaround checklist"}
        tags={<><Reg value={v.registration} /><span className={`tag ${ready ? "ok" : "bad"}`}>{ready ? "Ready" : "Dirty"}</span></>}
        actions={ready
          ? <button className="btn" type="button" onClick={() => markDirty(v.slug)}>Mark as dirty</button>
          : <button className="btn" type="button" onClick={() => tickAllPrep(v.slug)}>Tick everything</button>}
      />
      {ready
        ? <p className="notice ok prep-done" role="status"><Check size={14} /> {v.name} is ready{p.readyAt ? `, since ${plainDay(p.readyAt.slice(0, 10))}` : ""}. <Link href="/prep">Back to prep</Link></p>
        : <p className="notice prep-done">{done.size} of {PREP_ITEMS.length} done. {v.name} moves to ready when every job is ticked.</p>}
      <div className="stack prep-groups">
        {groups.map((g) => (
          <section key={g} className="panel sticker" aria-labelledby={`g-${g}`}>
            <h2 id={`g-${g}`} className="prep-group-title">{g}</h2>
            <ul className="prep-list">
              {PREP_ITEMS.filter((i) => i.group === g).map((i) => (
                <li key={i.key}>
                  <button type="button" className={"prep-item" + (done.has(i.key) ? " is-done" : "")} aria-pressed={done.has(i.key)} onClick={() => togglePrep(v.slug, i.key)}>
                    <span className="tick" aria-hidden="true">{done.has(i.key) && <Check />}</span>
                    <span>{i.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
