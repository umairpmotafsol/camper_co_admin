"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Download, Plus } from "@/components/Icons";
import { IdTag, PageHead, Search, Tabs, Who, matches, rowLink, useData } from "@/components/ui";
import { downloadCsv } from "@/lib/csv";
import { customerStats, idStatus, type IdStatus } from "@/lib/derive";
import { gbp, shortDay, todayISO } from "@/lib/format";

export default function CustomersPage() {
  const db = useData();
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | IdStatus>("all");
  const [q, setQ] = useState("");
  const rows = [...db.customers]
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
    .map((c) => ({ c, id: idStatus(db, c.id), s: customerStats(db, c.id) }));
  const count = (s: IdStatus) => rows.filter((r) => r.id === s).length;
  const shown = rows.filter((r) => (filter === "all" || r.id === filter) && matches(q, r.c.fullName, r.c.email, r.c.phone, r.c.town, r.c.postcode));

  return (
    <>
      <PageHead
        title="Customers"
        intro="Hirers, their documents and everything they've booked with you."
        actions={<>
          <button className="btn" type="button" onClick={() => downloadCsv(`customers-${todayISO()}`, ["Name", "Email", "Phone", "Address", "Town", "Postcode", "ID", "Hires", "Spent", "Outstanding", "Customer since"],
            shown.map(({ c, id, s }) => [c.fullName, c.email, c.phone, [c.address1, c.address2].filter(Boolean).join(", "), c.town, c.postcode, id, s.hires, s.spent, s.outstanding, c.createdAt]))}><Download /> Export</button>
          <Link className="btn btn-primary" href="/customers/new"><Plus /> Add customer</Link>
        </>}
      />
      <div className="toolbar">
        <Tabs label="Show customers" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: rows.length },
          { value: "checked", label: "ID checked", count: count("checked") },
          { value: "review", label: "To review", count: count("review") },
          { value: "missing", label: "Missing", count: count("missing") },
        ]} />
        <Search label="Search customers…" value={q} onChange={setQ} />
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Customer</th><th>Town</th><th>ID status</th><th className="r">Hires</th><th className="r">Spent</th><th>Next hire</th></tr></thead>
          <tbody>
            {shown.length ? shown.map(({ c, id, s }) => (
              <tr key={c.id} {...rowLink(router, `/customers/${c.id}`)}>
                <td><Link href={`/customers/${c.id}`}><Who name={c.fullName} sub={c.email} /></Link></td>
                <td>{c.town || "—"}<span className="sub">{c.postcode}</span></td>
                <td><IdTag status={id} /></td>
                <td className="r">{s.hires}</td>
                <td className="r">{gbp(s.spent)}</td>
                <td>{s.next ? shortDay(s.next.from) : "—"}</td>
              </tr>
            )) : <tr className="empty-row"><td colSpan={6}>No customers match.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Showing {shown.length} of {rows.length} customers.</p>
    </>
  );
}
