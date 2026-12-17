"use client";

import Link from "next/link";
import { use, useState } from "react";
import { Printer } from "@/components/Icons";
import { Dialog, Figs, PageHead, useData } from "@/components/ui";
import { addCharge, decideFinding, finaliseAssessment, removeCharge, runAiCheck, saveAssessmentNotes, settlement } from "@/lib/actions";
import { customerOf, money, vehicleOf } from "@/lib/derive";
import { gbp, plainDay, plural, shortDay } from "@/lib/format";
import { ANGLE_LABEL, CLEAN_LABEL, FUEL_LABEL, PHOTO_ANGLES, changes, photoPairs, sheetCharges, type Change } from "@/lib/inspection";
import type { Assessment, Booking, DamageSheet, Finding, SettleOutcome } from "@/lib/types";

/* The damage report: the out sheet against the in sheet, the photos in pairs, the AI check's
   suggestions, the charges, and how they settle against the deposit. */

const COND: Record<string, string> = { ok: "OK", minor: "Minor damage", major: "Major damage", attention: "Needs attention" };
const EMPTY: Assessment = { status: "draft", findings: [], charges: [], notes: "" };

export function DamageReport({ params }: { params: Promise<{ ref: string }> }) {
  const ref = decodeURIComponent(use(params).ref);
  const db = useData();
  const b = db.bookings.find((x) => x.reference === ref);
  const [zoom, setZoom] = useState<string | null>(null);
  if (!b) return <PageHead title="Booking not found" back={{ href: "/bookings", label: "All bookings" }} />;
  const c = customerOf(db, b.customerId)!;
  const v = vehicleOf(db, b.vanSlug)!;
  const out = b.damage.collection, back = b.damage.return;
  const a = b.assessment ?? EMPTY;
  const final = a.status === "final";

  const head = (
    <PageHead
      back={{ href: `/bookings/${b.reference}`, label: "Back to booking" }}
      title="Damage report & refund"
      intro={`${b.reference} · ${c.fullName} · ${v.name} · out ${shortDay(b.from)}, in ${shortDay(b.to)}`}
      tags={<span className={`tag ${final ? "ok" : "warn"}`}>{final ? `Settled ${plainDay(a.finalisedAt!)}` : b.depositStatus === "held" && back ? "Refund pending" : "Draft"}</span>}
      actions={<>
        <Link className="btn" href={`/bookings/${b.reference}/damage?sheet=out`}>Out sheet</Link>
        <Link className="btn" href={`/bookings/${b.reference}/damage?sheet=in`}>In sheet</Link>
        <button className="btn" type="button" onClick={() => window.print()}><Printer /> Print</button>
      </>}
    />
  );

  if (!out || !back) {
    return (
      <>
        {head}
        <div className="notice" style={{ maxWidth: 720 }}>
          <p>The report compares the out sheet with the in sheet, so it needs both. {out ? "The in sheet is done when the van comes back." : "Neither sheet is done yet."}</p>
          <p style={{ marginTop: 8 }}><Link href={`/bookings/${b.reference}/damage?sheet=${out ? "in" : "out"}`}>Open the {out ? "in" : "out"} sheet</Link></p>
        </div>
      </>
    );
  }

  const list = changes(out, back);
  const worse = list.filter((x) => x.worse);
  const driven = Number(back.mileage) - Number(out.mileage);
  const flagged = new Set(a.findings.filter((f) => f.state !== "dismissed").map((f) => f.angle));

  return (
    <>
      {head}
      <Figs items={[
        { label: "Miles driven", value: driven > 0 ? driven.toLocaleString("en-GB") : "—", note: `${Number(out.mileage).toLocaleString("en-GB")} out, ${Number(back.mileage).toLocaleString("en-GB")} in` },
        { label: "Fuel", value: FUEL_LABEL[back.fuel], note: `Went out ${FUEL_LABEL[out.fuel].toLowerCase()}` },
        { label: "Cleanliness", value: CLEAN_LABEL[back.cleanliness], note: `Went out ${CLEAN_LABEL[out.cleanliness].toLowerCase()}` },
        { label: "New on the in sheet", value: worse.length, note: worse.length ? "areas worse than when it went out" : "Nothing worse than at collection" },
      ]} />

      <div className="cols">
        <div className="stack">
          <ChangesPanel list={list} />
          <PhotosPanel out={out} back={back} flagged={flagged} onZoom={setZoom} />
          <AiPanel b={b} a={a} out={out} back={back} final={final} onZoom={setZoom} />
          <ChargesPanel b={b} a={a} out={out} back={back} final={final} />
        </div>
        <aside className="stack report-aside">
          <Outcome b={b} a={a} email={c.email} deposit={money(db, b).deposit} final={final} />
        </aside>
      </div>

      <Dialog open={!!zoom} onClose={() => setZoom(null)} title={zoom ? `${ANGLE_LABEL[zoom]}: out and in` : ""}>
        {zoom && (
          <div className="zoom-pair">
            {/* eslint-disable @next/next/no-img-element -- photos are data URLs from the sheets */}
            <figure><img src={out.shots?.[zoom]?.image} alt={`${ANGLE_LABEL[zoom]}, going out`} /><figcaption>Out · {plainDay(out.date)}</figcaption></figure>
            <figure><img src={back.shots?.[zoom]?.image} alt={`${ANGLE_LABEL[zoom]}, coming in`} /><figcaption>In · {plainDay(back.date)}</figcaption></figure>
            {/* eslint-enable @next/next/no-img-element */}
            <button className="btn" type="button" onClick={() => setZoom(null)}>Close</button>
          </div>
        )}
      </Dialog>
    </>
  );
}

function ChangesPanel({ list }: { list: Change[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? list : list.filter((x) => x.worse || x.better);
  return (
    <section className="panel sticker" aria-labelledby="chg-title">
      <div className="panel-head">
        <h2 id="chg-title">Out against in</h2>
        <button className="link-btn" type="button" onClick={() => setAll(!all)}>{all ? "Show changes only" : `Show all ${list.length} checks`}</button>
      </div>
      {shown.length ? (
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Area</th><th>Out</th><th>In</th><th /></tr></thead>
            <tbody>
              {shown.map((x) => (
                <tr key={x.key} className={x.worse ? "row-worse" : undefined}>
                  <td><b>{x.area}</b></td>
                  <td>{COND[x.out]}{x.outNote && <span className="sub">{x.outNote}</span>}</td>
                  <td>{COND[x.in]}{x.inNote && <span className="sub">{x.inNote}</span>}</td>
                  <td className="r">{x.worse ? <span className="tag bad">New</span> : x.better ? <span className="tag ok">Better</span> : <span className="tag muted">Same</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="muted">Every area is the same as when the van went out.</p>}
    </section>
  );
}

function PhotosPanel({ out, back, flagged, onZoom }: { out: DamageSheet; back: DamageSheet; flagged: Set<string | undefined>; onZoom: (k: string) => void }) {
  const pairs = photoPairs(out, back);
  return (
    <section className="panel sticker" aria-labelledby="pairs-title">
      <div className="panel-head"><h2 id="pairs-title">Photos side by side</h2><p>{pairs} of {PHOTO_ANGLES.length} angles have both photos. Tap a pair to enlarge.</p></div>
      <div className="pairs">
        {PHOTO_ANGLES.map((x) => {
          const o = out.shots?.[x.key], i = back.shots?.[x.key];
          return (
            <button key={x.key} type="button" className={"pair" + (flagged.has(x.key) ? " is-flagged" : "")} disabled={!o || !i} onClick={() => onZoom(x.key)} aria-label={`${x.label}${flagged.has(x.key) ? ", flagged by the AI check" : ""}: compare out and in`}>
              <span className="pair-imgs">
                {/* eslint-disable @next/next/no-img-element -- photos are data URLs from the sheets */}
                {o ? <img src={o.image} alt="" /> : <span className="pair-none">No out photo</span>}
                {i ? <img src={i.image} alt="" /> : <span className="pair-none">No in photo</span>}
                {/* eslint-enable @next/next/no-img-element */}
              </span>
              <span className="pair-label"><b>{x.label}</b>{flagged.has(x.key) && <span className="tag warn">Flagged</span>}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function AiPanel({ b, a, out, back, final, onZoom }: { b: Booking; a: Assessment; out: DamageSheet; back: DamageSheet; final: boolean; onZoom: (k: string) => void }) {
  const [busy, setBusy] = useState(false);
  const pairs = photoPairs(out, back);
  const open = a.findings.filter((f) => f.state === "new").length;

  function run() {
    setBusy(true);
    // The real check takes a few seconds per photo pair on the backend.
    setTimeout(() => { runAiCheck(b.reference); setBusy(false); }, 1400);
  }

  return (
    <section className="panel sticker ai-panel" aria-labelledby="ai-title">
      <div className="panel-head">
        <h2 id="ai-title">AI damage check</h2>
        {a.checkedAt && <p>Checked {plainDay(a.checkedAt)} · {plural(a.findings.length, "possible new damage", "possible new damages")}{open ? `, ${open} to decide` : ""}</p>}
      </div>
      <p className="muted">Compares each out photo with its in photo and lists anything that looks new. Nothing is charged until you add it.</p>
      {!final && (
        <div className="form-actions">
          <button className="btn btn-primary" type="button" onClick={run} disabled={busy || !pairs} aria-busy={busy}>
            {busy ? <><span className="spinner" aria-hidden="true" /> Comparing {plural(pairs, "photo pair")}…</> : a.checkedAt ? "Run the check again" : `Compare ${plural(pairs, "photo pair")}`}
          </button>
          {!pairs && <span className="muted">Add photos to both sheets first.</span>}
        </div>
      )}
      {a.checkedAt && (a.findings.length ? (
        <ul className="findings">
          {a.findings.map((f) => <FindingCard key={f.id} b={b} f={f} out={out} back={back} final={final} onZoom={onZoom} />)}
        </ul>
      ) : <p className="notice ok">No new damage found in the photos.</p>)}
      <p className="ai-note">Sample results for now: they come from what the in sheet recorded. Once the backend is connected, each photo pair is sent to the AI model and its findings appear here in the same way.</p>
    </section>
  );
}

function FindingCard({ b, f, out, back, final, onZoom }: { b: Booking; f: Finding; out: DamageSheet; back: DamageSheet; final: boolean; onZoom: (k: string) => void }) {
  const [amount, setAmount] = useState(String(f.suggested));
  const o = f.angle ? out.shots?.[f.angle] : undefined, i = f.angle ? back.shots?.[f.angle] : undefined;
  const value = Number(amount);
  return (
    <li className={`finding is-${f.state}`}>
      {o && i && f.angle && (
        <button type="button" className="finding-imgs" onClick={() => onZoom(f.angle!)} aria-label={`Enlarge ${ANGLE_LABEL[f.angle]} photos`}>
          {/* eslint-disable @next/next/no-img-element -- photos are data URLs from the sheets */}
          <img src={o.image} alt="" /><img src={i.image} alt="" />
          {/* eslint-enable @next/next/no-img-element */}
        </button>
      )}
      <div className="finding-body">
        <p className="finding-head"><b>{f.area}</b><span className={`tag ${f.severity === "major" ? "bad" : "warn"}`}>{f.severity === "major" ? "Major" : "Minor"}</span></p>
        <p>{f.title}</p>
        <p className="confidence"><span className="bar" aria-hidden="true"><span style={{ width: `${Math.round(f.confidence * 100)}%` }} /></span>{Math.round(f.confidence * 100)}% sure</p>
        {f.state === "new" && !final ? (
          <div className="price-set">
            <label className="money-field"><span aria-hidden="true">£</span>
              <input className="input" inputMode="numeric" aria-label={`Charge for ${f.area}`} value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
            </label>
            <button className="btn btn-sm btn-primary" type="button" disabled={!(value > 0)} onClick={() => decideFinding(b.reference, f.id, "added", value)}>Add to charges</button>
            <button className="btn btn-sm" type="button" onClick={() => decideFinding(b.reference, f.id, "dismissed")}>Dismiss</button>
          </div>
        ) : (
          <p className="finding-state">
            {f.state === "added" ? "Added to charges" : f.state === "dismissed" ? "Dismissed, not charged" : "Not decided"}
            {!final && f.state !== "new" && <> · <button className="link-btn" type="button" onClick={() => decideFinding(b.reference, f.id, "new")}>Undo</button></>}
          </p>
        )}
      </div>
    </li>
  );
}

function ChargesPanel({ b, a, out, back, final }: { b: Booking; a: Assessment; out: DamageSheet; back: DamageSheet; final: boolean }) {
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const total = a.charges.reduce((s, x) => s + x.amount, 0);
  const suggestions = sheetCharges(out, back).filter((sg) => !a.charges.some((x) => x.label === sg.label));
  const SOURCE = { sheet: "From the sheets", ai: "AI check", manual: "Added by hand" };

  return (
    <section className="panel sticker" aria-labelledby="charges-title">
      <div className="panel-head"><h2 id="charges-title">Charges</h2><p>{a.charges.length ? `${plural(a.charges.length, "charge")} · ${gbp(total)}` : "No charges yet"}</p></div>
      {!final && suggestions.length > 0 && (
        <div className="suggest">
          <span className="muted">Suggested from the sheets:</span>
          {suggestions.map((sg) => <button key={sg.label} className="btn btn-sm" type="button" onClick={() => addCharge(b.reference, sg)}>+ {sg.label} · {gbp(sg.amount)}</button>)}
        </div>
      )}
      {a.charges.length > 0 && (
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Charge</th><th>From</th><th className="r">Amount</th>{!final && <th />}</tr></thead>
            <tbody>
              {a.charges.map((x) => (
                <tr key={x.id}>
                  <td>{x.label}</td>
                  <td><span className="sub">{SOURCE[x.source]}</span></td>
                  <td className="r"><b>{gbp(x.amount)}</b></td>
                  {!final && <td className="r"><button className="link-btn" type="button" onClick={() => removeCharge(b.reference, x.id)}>Remove</button></td>}
                </tr>
              ))}
              <tr><td colSpan={2}><b>Total</b></td><td className="r"><b>{gbp(total)}</b></td>{!final && <td />}</tr>
            </tbody>
          </table>
        </div>
      )}
      {!final && (
        <form className="add-charge" onSubmit={(e) => { e.preventDefault(); if (label.trim() && Number(amount) > 0) { addCharge(b.reference, { label, amount: Number(amount), source: "manual" }); setLabel(""); setAmount(""); } }}>
          <input className="input" aria-label="Charge description" placeholder="Add a charge, e.g. Replacement awning arm" value={label} onChange={(e) => setLabel(e.target.value)} />
          <label className="money-field"><span aria-hidden="true">£</span><input className="input" inputMode="numeric" aria-label="Amount in pounds" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} /></label>
          <button className="btn" type="submit" disabled={!label.trim() || !(Number(amount) > 0)}>Add</button>
        </form>
      )}
    </section>
  );
}

function Outcome({ b, a, email, deposit, final }: { b: Booking; a: Assessment; email: string; deposit: number; final: boolean }) {
  const [notes, setNotes] = useState(a.notes);
  const total = a.charges.reduce((s, x) => s + x.amount, 0);
  const [choice, setChoice] = useState<SettleOutcome>(a.outcome ?? (total ? "deduct" : "full"));
  const [error, setError] = useState("");
  const outcome = final ? a.outcome ?? "deduct" : choice;
  const held = b.depositStatus === "held" ? deposit : 0;
  const live = settlement(outcome === "full" ? 0 : total, held, outcome);
  const kept = final ? a.kept ?? 0 : live.kept;
  const refunded = final ? a.refunded ?? 0 : live.refunded;
  const due = final ? a.due ?? 0 : live.due;
  const undecided = a.findings.filter((f) => f.state === "new").length;
  const blocked = outcome === "deduct" && undecided > 0;
  const sent = (b.emails ?? []).find((e) => e.kind === "charges");
  const label = outcome === "full" ? `Refund the full ${gbp(refunded)}` : outcome === "none" ? `Keep the ${gbp(kept)} deposit` : due ? `Keep ${gbp(kept)} and ask for ${gbp(due)}` : `Refund ${gbp(refunded)}, keeping ${gbp(kept)}`;
  const OPTIONS: { value: SettleOutcome; title: string; text: string }[] = [
    { value: "full", title: "Full refund", text: total ? `All good: refund the whole deposit and waive the ${gbp(total)} charges.` : "All good: refund the whole deposit." },
    { value: "deduct", title: "Refund minus deductions", text: total ? `Keep ${gbp(Math.min(total, held))} for the charges and refund the rest.` : "Add charges first, then refund what's left." },
    { value: "none", title: "No refund", text: "Keep the whole deposit. Say why in the note to the customer." },
  ];

  function finalise() {
    setError("");
    if (outcome === "none" && !notes.trim()) { setError("Add a note for the customer saying why the deposit isn't being refunded."); return; }
    if (outcome === "deduct" && !total) { setError("There are no charges to deduct. Choose Full refund, or add charges."); return; }
    const lines = [held ? `Deposit held: ${gbp(held)}` : "No deposit is held", kept ? `Kept: ${gbp(kept)}` : "", `Refunded to the customer: ${gbp(refunded)}`, due ? `Still to pay, by payment link: ${gbp(due)}` : ""].filter(Boolean);
    if (!confirm(`Settle the deposit for ${b.reference}?\n\n${lines.join("\n")}\n\nThe customer is emailed the report. This can't be undone.`)) return;
    try {
      saveAssessmentNotes(b.reference, notes);
      finaliseAssessment(b.reference, outcome);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <section className="panel sticker outcome" aria-labelledby="out-title">
      <h2 id="out-title">{final ? "Deposit settled" : "Settle the deposit"}</h2>
      {!final && (
        <fieldset className="choice">
          <legend className="visually-hidden">How to settle the deposit</legend>
          {OPTIONS.map((o) => (
            <label key={o.value} className={choice === o.value ? "is-on" : undefined}>
              <input type="radio" name="settle" checked={choice === o.value} onChange={() => { setChoice(o.value); setError(""); }} />
              <span><b>{o.title}</b><small>{o.text}</small></span>
            </label>
          ))}
        </fieldset>
      )}
      <dl className="money-lines">
        <dt>Deposit {b.depositStatus === "held" || final ? "held" : "not held"}</dt><dd>{gbp(held || (final ? (a.kept ?? 0) + (a.refunded ?? 0) : 0))}</dd>
        <dt>Charges{outcome === "full" && total ? " (waived)" : ""}</dt><dd>{gbp(outcome === "full" ? 0 : total)}</dd>
        <dt>Kept from the deposit</dt><dd>{gbp(kept)}</dd>
        <dt className="strong">Refund to the customer</dt><dd className="strong">{gbp(refunded)}</dd>
        {due > 0 && <><dt className="strong due">Still to pay</dt><dd className="strong due">{gbp(due)}</dd></>}
      </dl>
      {final ? <>
        <p className="notice ok">{{ full: "Refunded in full", deduct: "Refunded minus deductions", none: "Deposit kept, no refund" }[outcome]} on {plainDay(a.finalisedAt!)}. {sent?.status === "sent" ? `The report was emailed to ${sent.to}.` : `The report will be emailed to ${email} once the backend is connected.`}{due ? " The amount still to pay is in the payment history as a payment link." : ""}</p>
        {a.notes && <p className="muted">{a.notes}</p>}
      </> : <>
        <label className="field" htmlFor="report-notes"><span className="label">Note for the customer{outcome === "none" ? "" : " (optional)"}</span>
          <textarea id="report-notes" className="textarea" rows={3} value={notes} onChange={(e) => { setNotes(e.target.value); setError(""); }} onBlur={() => saveAssessmentNotes(b.reference, notes)} placeholder={outcome === "none" ? "Why the deposit is being kept. Shown on the report they're emailed." : "Shown on the report they're emailed."} />
        </label>
        {blocked && <p className="notice">{plural(undecided, "AI finding")} still to decide. Add {undecided === 1 ? "it" : "them"} to the charges or dismiss {undecided === 1 ? "it" : "them"} first.</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="button" disabled={blocked} onClick={finalise}>{label}</button>
        <p className="muted" style={{ fontSize: ".86rem" }}>The customer is emailed the report and what happened to their deposit.{due ? " What the deposit doesn't cover is asked for with a payment link." : ""}</p>
      </>}
    </section>
  );
}
