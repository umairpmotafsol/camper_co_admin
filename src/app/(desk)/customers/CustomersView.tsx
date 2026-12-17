"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Download, Plus } from "@/components/Icons";
import { RecordPaymentDialog } from "@/components/PaymentDialog";
import { Figs, IdTag, PageHead, PayTag, Search, Tabs, Who, matches, rowLink, useData } from "@/components/ui";
import { downloadCsv } from "@/lib/csv";
import { bookingsOf, customerOf, customerStats, idStatus, money, sameMonth, stage, creditOf } from "@/lib/derive";
import { gbp, shortDay, todayISO } from "@/lib/format";
import type { DB } from "@/lib/types";

type Filter = "all" | "due" | "paid" | "review" | "missing";
const FILTERS: Filter[] = ["all", "due", "paid", "review", "missing"];

/** Money on a customer's live hires (confirmed and not yet returned). */
function livePayments(db: DB, customerId: string) {
  const live = bookingsOf(db, customerId).filter((b) => b.status === "confirmed" && stage(b) !== "returned");
  return live.reduce((s, b) => {
    const m = money(db, b);
    return { paid: s.paid + m.paid, balance: s.balance + m.balance, requested: s.requested + m.requested };
  }, { paid: 0, balance: 0, requested: 0 });
}

export function CustomersView() {
  const db = useData();
  const router = useRouter();
  const start = useSearchParams().get("show") as Filter | null;
  const [filter, setFilter] = useState<Filter>(start && FILTERS.includes(start) ? start : "all");
  const [q, setQ] = useState("");
  const [recording, setRecording] = useState(false);
  const t = todayISO();

  const rows = [...db.customers]
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
    .map((c) => ({ c, id: idStatus(db, c.id), s: customerStats(db, c.id), pay: livePayments(db, c.id) }));
  const due = rows.filter((r) => r.pay.balance > 0);
  const paid = rows.filter((r) => r.s.hires > 0 && r.pay.balance === 0);
  const shown = rows.filter((r) => {
    const keep = filter === "all" || (filter === "due" && r.pay.balance > 0) || (filter === "paid" && r.s.hires > 0 && r.pay.balance === 0) || r.id === filter;
    return keep && matches(q, r.c.fullName, r.c.email, r.c.phone, r.c.town, r.c.postcode);
  });

  // Money figures, previously on the Payments page.
  const received = db.payments.filter((p) => p.status === "received" && p.kind !== "Deposit refund" && sameMonth(p.date, t)).reduce((s, p) => s + p.amount, 0);
  const refunds = db.payments.filter((p) => p.kind === "Deposit refund" && sameMonth(p.date, t)).reduce((s, p) => s + p.amount, 0);
  const held = db.bookings.filter((b) => b.depositStatus === "held");
  const deposits = held.reduce((s, b) => s + money(db, b).deposit, 0);
  const outstanding = due.reduce((s, r) => s + r.pay.balance, 0);

  const payStatus = (r: (typeof rows)[number]) => (r.s.hires === 0 ? "No hires" : r.pay.balance === 0 ? "Paid" : r.pay.paid ? "Part paid" : "Unpaid");

  function exportStatement() {
    const name = (ref: string) => {
      const b = db.bookings.find((x) => x.reference === ref);
      return b ? customerOf(db, b.customerId)?.fullName ?? "" : "";
    };
    downloadCsv(`payments-${t}`, ["Date", "Reference", "Customer", "Description", "Method", "Amount", "Status"],
      [...db.payments].sort((a, b) => b.date.localeCompare(a.date)).map((p) => [p.date, p.reference, name(p.reference), p.kind, p.method, p.kind === "Deposit refund" ? -p.amount : p.amount, p.status]));
  }

  return (
    <>
      <PageHead
        title="Customers & payments"
        intro="Every hirer, their ID checks and what they've paid or still owe."
        actions={<>
          <button className="btn" type="button" onClick={() => downloadCsv(`customers-${t}`, ["Name", "Email", "Phone", "Address", "Town", "Postcode", "ID", "Hires", "Paid to date", "Payment status", "Balance due", "Requested", "Customer since"],
            shown.map((r) => [r.c.fullName, r.c.email, r.c.phone, [r.c.address1, r.c.address2].filter(Boolean).join(", "), r.c.town, r.c.postcode, r.id, r.s.hires, r.s.spent, payStatus(r), r.pay.balance, r.pay.requested, r.c.createdAt]))}><Download /> Export customers</button>
          <button className="btn" type="button" onClick={exportStatement}><Download /> Export payments</button>
          <button className="btn" type="button" onClick={() => setRecording(true)}><Plus /> Record payment</button>
          <Link className="btn btn-primary" href="/customers/new"><Plus /> Add customer</Link>
        </>}
      />
      <Figs items={[
        { label: "Received this month", value: gbp(received) },
        { label: "Outstanding", value: gbp(outstanding), note: `${due.length} ${due.length === 1 ? "customer" : "customers"} with a balance` },
        { label: "Deposits held", value: gbp(deposits), note: `${held.length} hires` },
        { label: "Refunded this month", value: gbp(refunds) },
      ]} />
      <div className="toolbar">
        <Tabs label="Show customers" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: rows.length },
          { value: "due", label: "Balance due", count: due.length },
          { value: "paid", label: "Paid", count: paid.length },
          { value: "review", label: "ID to review", count: rows.filter((r) => r.id === "review").length },
          { value: "missing", label: "ID missing", count: rows.filter((r) => r.id === "missing").length },
        ]} />
        <Search label="Search customers…" value={q} onChange={setQ} />
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Customer</th><th>ID status</th><th className="r">Hires</th><th className="r">Paid to date</th><th>Payment</th><th>Next hire</th></tr></thead>
          <tbody>
            {shown.length ? shown.map((r) => (
              <tr key={r.c.id} {...rowLink(router, `/customers/${r.c.id}`)}>
                <td><Link href={`/customers/${r.c.id}`}><Who name={r.c.fullName} sub={r.c.email} /></Link></td>
                <td><IdTag status={r.id} /></td>
                <td className="r">{r.s.hires}</td>
                <td className="r">{gbp(r.s.spent)}</td>
                <td>
                  {r.s.hires === 0 ? <span className="muted">No hires</span> : <PayTag balance={r.pay.balance} paid={r.pay.paid} />}
                  {creditOf(db, r.c.id) > 0 && <span className="sub">{gbp(creditOf(db, r.c.id))} account credit</span>}
                  {r.pay.requested > 0 && <span className="sub">{r.pay.requested >= r.pay.balance ? "Request sent" : `${gbp(r.pay.requested)} requested`}</span>}
                </td>
                <td>{r.s.next ? shortDay(r.s.next.from) : "—"}</td>
              </tr>
            )) : <tr className="empty-row"><td colSpan={6}>No customers match.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Showing {shown.length} of {rows.length} customers. Payment status covers upcoming and current hires. Open a customer to see each payment or mark a requested one as received.</p>
      <RecordPaymentDialog open={recording} onClose={() => setRecording(false)} />
    </>
  );
}
