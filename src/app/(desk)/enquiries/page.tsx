"use client";

import { useState } from "react";
import { Download } from "@/components/Icons";
import { PageHead, Search, Tabs, matches, useData } from "@/components/ui";
import { setEnquiryStatus } from "@/lib/actions";
import { downloadCsv } from "@/lib/csv";
import { dayYear, todayISO } from "@/lib/format";

export default function EnquiriesPage() {
  const db = useData();
  const [filter, setFilter] = useState<"new" | "handled" | "all">("new");
  const [q, setQ] = useState("");
  const rows = [...db.enquiries].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const shown = rows.filter((e) => (filter === "all" || e.status === filter) && matches(q, e.name, e.email, e.phone, e.message));

  return (
    <>
      <PageHead
        title="Enquiries"
        intro="Messages sent from the website contact form."
        actions={<button className="btn" type="button" onClick={() => downloadCsv(`enquiries-${todayISO()}`, ["Received", "Name", "Email", "Phone", "Message", "Status"],
          shown.map((e) => [e.createdAt.slice(0, 10), e.name, e.email, e.phone, e.message, e.status]))}><Download /> Export</button>}
      />
      <div className="toolbar">
        <Tabs label="Show enquiries" value={filter} onChange={setFilter} options={[
          { value: "new", label: "New", count: rows.filter((e) => e.status === "new").length },
          { value: "handled", label: "Handled", count: rows.filter((e) => e.status === "handled").length },
          { value: "all", label: "All", count: rows.length },
        ]} />
        <Search label="Search enquiries…" value={q} onChange={setQ} />
      </div>
      <div className="stack">
        {shown.map((e) => (
          <article key={e.id} className="panel sticker">
            <div className="panel-head">
              <div>
                <h2>{e.name}</h2>
                <p>{e.email}{e.phone && ` · ${e.phone}`} · {dayYear(e.createdAt)}</p>
              </div>
              <span className={`tag ${e.status === "new" ? "brand" : "muted"}`}>{e.status === "new" ? "New" : "Handled"}</span>
            </div>
            <p style={{ whiteSpace: "pre-line", marginBottom: 14 }}>{e.message}</p>
            {e.status === "new"
              ? <button className="btn btn-sm btn-primary" type="button" onClick={() => setEnquiryStatus(e.id, "handled")}>Mark as handled</button>
              : <button className="btn btn-sm" type="button" onClick={() => setEnquiryStatus(e.id, "new")}>Reopen</button>}
          </article>
        ))}
        {!shown.length && <p className="muted">{filter === "new" && !q ? "No new enquiries. You're all caught up." : "No enquiries match."}</p>}
      </div>
    </>
  );
}
