"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, Download } from "@/components/Icons";
import { Figs, PageHead, Search, StageTag, Tabs, Who, matches, rowLink, useData } from "@/components/ui";
import { requestDocuments, reviewDocument } from "@/lib/actions";
import { downloadCsv } from "@/lib/csv";
import { DOC_LABEL, REQUIRED_DOCS, bookingsOf, customerOf, docOf, stage, vehicleOf } from "@/lib/derive";
import { bytes, plainDay, shortDay, todayISO } from "@/lib/format";
import type { Booking, Customer, CustomerDocument, DB, DocumentKind } from "@/lib/types";

/* The documents desk. The list has one row per customer; opening a customer (?customer=id)
   shows each of their documents with the checks done right there. */

type DocState = "to_review" | "verified" | "rejected" | "missing";
type PersonStatus = "to_review" | "missing" | "verified";

const DOC_TONE: Record<DocState, { label: string; tone: string }> = {
  to_review: { label: "To review", tone: "warn" },
  verified: { label: "Verified", tone: "ok" },
  rejected: { label: "Rejected", tone: "bad" },
  missing: { label: "Missing", tone: "bad" },
};
const PERSON: Record<PersonStatus, { label: string; tone: string }> = {
  to_review: { label: "To review", tone: "warn" },
  missing: { label: "Missing documents", tone: "bad" },
  verified: { label: "All verified", tone: "ok" },
};
const KINDS: DocumentKind[] = [...REQUIRED_DOCS, "licence"];

/** The hire that matters most for paperwork: the next or current one, otherwise the latest. */
function keyBooking(db: DB, customerId: string, today: string): Booking | undefined {
  const all = bookingsOf(db, customerId);
  const live = all.filter((b) => b.status === "confirmed" && ["upcoming", "on_hire"].includes(stage(b, today)));
  return live.sort((a, b) => a.from.localeCompare(b.from))[0] ?? all[0];
}

function personOf(db: DB, c: Customer, today: string) {
  const docs = db.documents.filter((d) => d.customerId === c.id);
  const state = (k: DocumentKind): DocState => docOf(db, c.id, k)?.status ?? "missing";
  const missing = REQUIRED_DOCS.filter((k) => state(k) === "missing");
  const toReview = docs.filter((d) => d.status === "to_review").length;
  const status: PersonStatus = toReview ? "to_review" : missing.length ? "missing" : "verified";
  const booking = keyBooking(db, c.id, today);
  const live = !!booking && booking.status === "confirmed" && ["upcoming", "on_hire"].includes(stage(booking, today));
  return { c, docs, state, missing, toReview, status, booking, live };
}
type Person = ReturnType<typeof personOf>;

/** Where the key hire stands, in a few words. */
function when(b: Booking, today: string) {
  const s = stage(b, today);
  if (s === "on_hire") return `On hire until ${shortDay(b.to)}`;
  if (s === "upcoming") return `Pick-up ${shortDay(b.from)}`;
  return `Hired ${shortDay(b.from)}`;
}

export function DocumentsView() {
  const db = useData();
  const only = useSearchParams().get("customer");
  const c = only ? customerOf(db, only) : undefined;
  return c ? <PersonDocuments person={personOf(db, c, todayISO())} /> : <PeopleList />;
}

/* ---------- the list: one row per customer ---------- */

function PeopleList() {
  const db = useData();
  const router = useRouter();
  const today = todayISO();
  const [filter, setFilter] = useState<"all" | PersonStatus>("all");
  const [q, setQ] = useState("");

  // Everyone with paperwork on file or a hire coming up.
  const people = db.customers.map((c) => personOf(db, c, today)).filter((p) => p.docs.length || p.live);
  const count = (s: PersonStatus) => people.filter((p) => p.status === s).length;
  const rank = (p: Person) => ["to_review", "missing", "verified"].indexOf(p.status);
  const shown = people
    .filter((p) => (filter === "all" || p.status === filter)
      && matches(q, p.c.fullName, p.c.email, ...bookingsOf(db, p.c.id).map((b) => b.reference), ...p.docs.map((d) => d.fileName)))
    .sort((a, b) => rank(a) - rank(b)
      || (a.live && b.live ? a.booking!.from.localeCompare(b.booking!.from) : Number(b.live) - Number(a.live))
      || a.c.fullName.localeCompare(b.c.fullName));

  function exportCsv() {
    const rows: (string | number)[][] = [];
    for (const p of shown) {
      for (const d of p.docs) rows.push([p.c.fullName, DOC_LABEL[d.kind], d.reference, d.fileName, d.uploadedAt.slice(0, 10), DOC_TONE[d.status].label, d.reviewedAt ?? ""]);
      for (const k of p.missing) rows.push([p.c.fullName, DOC_LABEL[k], p.booking?.reference ?? "", "", "", "Missing", ""]);
    }
    downloadCsv(`documents-${today}`, ["Customer", "Document", "Booking", "File", "Uploaded", "Status", "Reviewed"], rows);
  }

  return (
    <>
      <PageHead
        title="Documents"
        intro="Photo ID and proof of address for each hirer. Open a customer to check their documents before the hire starts."
        actions={<button className="btn" type="button" onClick={exportCsv}><Download /> Export</button>}
      />
      <Figs items={[
        { label: "To review", value: count("to_review"), note: "customers with new uploads" },
        { label: "Missing documents", value: count("missing"), note: "customers still to send ID" },
        { label: "All verified", value: count("verified"), note: "customers ready on paperwork" },
      ]} />
      <div className="toolbar">
        <Tabs label="Show customers" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: people.length },
          { value: "to_review", label: "To review", count: count("to_review") },
          { value: "missing", label: "Missing", count: count("missing") },
          { value: "verified", label: "All verified", count: count("verified") },
        ]} />
        <Search label="Search name, booking or file…" value={q} onChange={setQ} />
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Customer</th><th>Booking</th><th>Documents</th><th>Status</th><th className="r"><span className="visually-hidden">Open</span></th></tr></thead>
          <tbody>
            {shown.length ? shown.map((p) => {
              const href = `/documents?customer=${p.c.id}`;
              const v = p.booking && vehicleOf(db, p.booking.vanSlug);
              return (
                <tr key={p.c.id} {...rowLink(router, href)}>
                  <td><Link href={href}><Who name={p.c.fullName} sub={p.c.email} /></Link></td>
                  <td className="nowrap">{p.booking ? <><b>{p.booking.reference}</b><span className="sub">{v?.name}</span><span className="sub">{when(p.booking, today)}</span></> : <span className="sub">No bookings</span>}</td>
                  <td><DocTags person={p} /></td>
                  <td><span className={`tag ${PERSON[p.status].tone}`}>{PERSON[p.status].label}</span></td>
                  <td className="r"><Link className={`btn btn-sm${p.status === "to_review" ? " btn-primary" : ""}`} href={href}>{p.status === "to_review" ? `Review ${p.toReview > 1 ? `(${p.toReview})` : ""}`.trim() : "Open"}</Link></td>
                </tr>
              );
            }) : <tr className="empty-row"><td colSpan={5}>No customers match. Try another filter or search.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Showing {shown.length} of {people.length} customers with documents or an upcoming hire.</p>
    </>
  );
}

/** One small tag per document, so the state of each is clear at a glance. */
function DocTags({ person }: { person: Person }) {
  const kinds = KINDS.filter((k) => k !== "licence" || person.state(k) !== "missing");
  return (
    <span className="doc-tags">
      {kinds.map((k) => {
        const s = person.state(k);
        return (
          <span key={k} className={`tag ${DOC_TONE[s].tone}`} title={`${DOC_LABEL[k]}: ${DOC_TONE[s].label}`}>
            {s === "verified" && <Check size={12} />}{DOC_LABEL[k]}{s !== "verified" && <span className="doc-tag-state">· {DOC_TONE[s].label.toLowerCase()}</span>}
          </span>
        );
      })}
    </span>
  );
}

/* ---------- one customer: every document, checked in place ---------- */

function PersonDocuments({ person }: { person: Person }) {
  const db = useData();
  const today = todayISO();
  const { c } = person;
  const requested = (k: DocumentKind) => db.documentRequests.find((r) => r.customerId === c.id && r.kind === k);
  const hires = bookingsOf(db, c.id).filter((b) => b.status === "confirmed");

  return (
    <>
      <PageHead
        back={{ href: "/documents", label: "All documents" }}
        title={c.fullName}
        intro={[c.email, c.phone].filter(Boolean).join(" · ")}
        tags={<span className={`tag ${PERSON[person.status].tone}`}>{PERSON[person.status].label}</span>}
        actions={<>
          <Link className="btn" href={`/customers/${c.id}`}>Customer profile</Link>
          {person.missing.length > 0 && <button className="btn btn-primary" type="button" onClick={() => requestDocuments(c.id, person.missing)}>Request missing documents</button>}
        </>}
      />
      <div className="cols">
        <div className="stack">
          <p className="notice">Check the name and address match the booking, and that each document is in date and clearly readable.</p>
          <div className="doc-cards">
            {KINDS.map((k) => (
              <DocCard key={k} kind={k} doc={docOf(db, c.id, k)} earlier={person.docs.filter((d) => d.kind === k && d.status === "rejected")} requestedAt={requested(k)?.requestedAt} customerId={c.id} />
            ))}
          </div>
        </div>
        <aside className="stack">
          <section className="panel sticker" aria-labelledby="hires-title">
            <div className="panel-head"><h2 id="hires-title">Bookings</h2></div>
            {hires.length ? (
              <ul className="rows">
                {hires.map((b) => (
                  <li key={b.reference}>
                    <span><Link href={`/bookings/${b.reference}`}><b>{b.reference}</b></Link><span className="sub">{vehicleOf(db, b.vanSlug)?.name} · {shortDay(b.from)} to {shortDay(b.to)}</span></span>
                    <StageTag stage={stage(b, today)} />
                  </li>
                ))}
              </ul>
            ) : <p className="muted">No bookings yet.</p>}
          </section>
        </aside>
      </div>
    </>
  );
}

function DocCard({ kind, doc, earlier, requestedAt, customerId }: { kind: DocumentKind; doc?: CustomerDocument; earlier: CustomerDocument[]; requestedAt?: string; customerId: string }) {
  const state: DocState = doc?.status ?? "missing";
  const optional = kind === "licence";
  return (
    <article className={`sticker doc-card${state === "to_review" ? " is-review" : ""}`} aria-labelledby={`doc-${kind}`}>
      <div className="doc-card-head">
        <h3 id={`doc-${kind}`}>{DOC_LABEL[kind]}</h3>
        {optional && !doc ? <span className="tag muted">Optional</span> : <span className={`tag ${DOC_TONE[state].tone}`}>{DOC_TONE[state].label}</span>}
      </div>
      {doc ? (
        <dl className="dl">
          <dt>File</dt><dd>{doc.fileName}<span className="sub">{bytes(doc.size)}</span></dd>
          <dt>Booking</dt><dd><Link href={`/bookings/${doc.reference}`}>{doc.reference}</Link></dd>
          <dt>Uploaded</dt><dd>{plainDay(doc.uploadedAt)}</dd>
          {doc.reviewedAt && doc.status !== "to_review" && <><dt>{doc.status === "verified" ? "Verified" : "Rejected"}</dt><dd>{plainDay(doc.reviewedAt)}</dd></>}
        </dl>
      ) : (
        <p className="muted">{optional ? "Not uploaded. The licence is seen at collection." : requestedAt ? `Not uploaded yet. Requested ${plainDay(requestedAt)}.` : "Not uploaded yet."}</p>
      )}
      {earlier.length > 0 && <p className="doc-earlier">Earlier upload rejected: {earlier.map((d) => `${d.fileName} (${shortDay(d.uploadedAt)})`).join(", ")}</p>}
      <div className="form-actions">
        {doc ? <>
          {doc.status !== "verified" && <button className="btn btn-sm btn-primary" type="button" onClick={() => reviewDocument(doc.id, "verified")}><Check size={14} /> Verify</button>}
          {doc.status === "to_review" && <button className="btn btn-sm btn-danger" type="button" onClick={() => reviewDocument(doc.id, "rejected")}>Reject</button>}
          {doc.status === "verified" && <button className="link-btn" type="button" onClick={() => reviewDocument(doc.id, "rejected")}>Reject instead</button>}
        </> : !optional && <button className="btn btn-sm" type="button" onClick={() => requestDocuments(customerId, [kind])}>{requestedAt ? "Request again" : "Request"}</button>}
      </div>
    </article>
  );
}
