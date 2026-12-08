"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Download } from "@/components/Icons";
import { Dialog, Figs, PageHead, Search, Tabs, Who, matches, useData } from "@/components/ui";
import { requestDocuments, reviewDocument } from "@/lib/actions";
import { downloadCsv } from "@/lib/csv";
import { DOC_LABEL, REQUIRED_DOCS, customerOf, docOf } from "@/lib/derive";
import { bytes, plainDay, todayISO } from "@/lib/format";
import type { CustomerDocument, DocumentKind } from "@/lib/types";

type Status = "to_review" | "verified" | "rejected" | "missing";
type Row = { key: string; customerId: string; kind: DocumentKind; status: Status; doc?: CustomerDocument; requestedAt?: string };
const STATUS: Record<Status, { label: string; tone: string }> = {
  to_review: { label: "To review", tone: "warn" },
  verified: { label: "Verified", tone: "ok" },
  rejected: { label: "Rejected", tone: "bad" },
  missing: { label: "Missing", tone: "bad" },
};

export function DocumentsView() {
  const db = useData();
  const router = useRouter();
  const only = useSearchParams().get("customer");
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const all: Row[] = [];
  for (const c of db.customers) {
    for (const d of db.documents.filter((x) => x.customerId === c.id)) all.push({ key: d.id, customerId: c.id, kind: d.kind, status: d.status, doc: d });
    // A required document with no live upload (none yet, or the last one was rejected) is missing.
    for (const kind of REQUIRED_DOCS) {
      if (docOf(db, c.id, kind)) continue;
      const req = db.documentRequests.find((r) => r.customerId === c.id && r.kind === kind);
      all.push({ key: `${c.id}:${kind}`, customerId: c.id, kind, status: "missing", requestedAt: req?.requestedAt });
    }
  }
  const scoped = only ? all.filter((r) => r.customerId === only) : all;
  const count = (s: Status) => scoped.filter((r) => r.status === s).length;
  const name = (id: string) => customerOf(db, id)?.fullName ?? "";
  const shown = scoped
    .filter((r) => (filter === "all" || r.status === filter) && matches(q, name(r.customerId), r.doc?.reference, r.doc?.fileName, DOC_LABEL[r.kind]))
    .sort((a, b) => order(a.status) - order(b.status) || name(a.customerId).localeCompare(name(b.customerId)));
  const viewing = db.documents.find((d) => d.id === open);
  const scopedName = only ? name(only) : "";

  return (
    <>
      <PageHead
        title={only ? `Documents · ${scopedName}` : "Documents"}
        intro="Photo ID and proof of address uploaded by hirers. Check each one before the hire starts."
        back={only ? { href: `/customers/${only}`, label: scopedName || "Customer" } : undefined}
        actions={<button className="btn" type="button" onClick={() => downloadCsv(`documents-${todayISO()}`, ["Customer", "Document", "Booking", "File", "Uploaded", "Status", "Reviewed", "Requested"],
          shown.map((r) => [name(r.customerId), DOC_LABEL[r.kind], r.doc?.reference ?? "", r.doc?.fileName ?? "", r.doc?.uploadedAt.slice(0, 10) ?? "", STATUS[r.status].label, r.doc?.reviewedAt ?? "", r.requestedAt ?? ""]))}><Download /> Export</button>}
      />
      <Figs items={[
        { label: "To review", value: count("to_review") },
        { label: "Verified", value: count("verified") },
        { label: "Missing", value: count("missing"), note: "required documents not uploaded" },
      ]} />
      <div className="toolbar">
        <Tabs label="Show documents" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: scoped.length },
          { value: "to_review", label: "To review", count: count("to_review") },
          { value: "verified", label: "Verified", count: count("verified") },
          { value: "rejected", label: "Rejected", count: count("rejected") },
          { value: "missing", label: "Missing", count: count("missing") },
        ]} />
        <div className="form-actions">
          {only && <button className="btn btn-sm" type="button" onClick={() => router.push("/documents")}>Show all customers</button>}
          <Search label="Search name, booking or file…" value={q} onChange={setQ} />
        </div>
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Customer</th><th>Document</th><th>File</th><th>Status</th><th className="r">Action</th></tr></thead>
          <tbody>
            {shown.length ? shown.map((r) => (
              <tr key={r.key}>
                <td><Link href={`/customers/${r.customerId}`}><Who name={name(r.customerId)} sub={r.doc ? r.doc.reference : undefined} /></Link></td>
                <td>{DOC_LABEL[r.kind]}</td>
                <td>{r.doc ? <>{r.doc.fileName}<span className="sub">{bytes(r.doc.size)} · uploaded {plainDay(r.doc.uploadedAt)}</span></> : <span className="sub">{r.requestedAt ? `Requested ${plainDay(r.requestedAt)}` : "Not requested yet"}</span>}</td>
                <td><span className={`tag ${STATUS[r.status].tone}`}>{STATUS[r.status].label}</span>{r.doc?.reviewedAt && r.status !== "to_review" && <span className="sub">{plainDay(r.doc.reviewedAt)}</span>}</td>
                <td className="r">
                  {r.doc
                    ? <button className={`btn btn-sm${r.status === "to_review" ? " btn-primary" : ""}`} type="button" onClick={() => setOpen(r.doc!.id)}>{r.status === "to_review" ? "Review" : "View"}</button>
                    : <button className="btn btn-sm" type="button" onClick={() => requestDocuments(r.customerId, [r.kind])}>{r.requestedAt ? "Request again" : "Request"}</button>}
                </td>
              </tr>
            )) : <tr className="empty-row"><td colSpan={5}>No documents match.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Showing {shown.length} of {scoped.length}. Missing rows are required documents with no upload, or whose upload was rejected.</p>

      <Dialog open={!!viewing} onClose={() => setOpen(null)} title={viewing ? `${DOC_LABEL[viewing.kind]} · ${name(viewing.customerId)}` : ""}>
        {viewing && (
          <div className="stack">
            <dl className="dl">
              <dt>File</dt><dd>{viewing.fileName} ({bytes(viewing.size)})</dd>
              <dt>Booking</dt><dd><Link href={`/bookings/${viewing.reference}`}>{viewing.reference}</Link></dd>
              <dt>Uploaded</dt><dd>{plainDay(viewing.uploadedAt)}</dd>
              <dt>Status</dt><dd><span className={`tag ${STATUS[viewing.status].tone}`}>{STATUS[viewing.status].label}</span></dd>
            </dl>
            <p className="notice">Check the name and address match the booking, and that the document is in date and clearly readable.</p>
            <div className="form-actions">
              {viewing.status !== "verified" && <button className="btn btn-primary" type="button" onClick={() => { reviewDocument(viewing.id, "verified"); setOpen(null); }}>Verify</button>}
              {viewing.status !== "rejected" && <button className="btn btn-danger" type="button" onClick={() => { reviewDocument(viewing.id, "rejected"); setOpen(null); }}>Reject</button>}
              <button className="btn" type="button" onClick={() => setOpen(null)}>Close</button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}

const order = (s: Status) => ["to_review", "missing", "rejected", "verified"].indexOf(s);
