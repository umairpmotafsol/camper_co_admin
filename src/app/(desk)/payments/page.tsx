"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, Plus } from "@/components/Icons";
import { MarkReceived, RecordPaymentDialog } from "@/components/PaymentDialog";
import { Figs, PageHead, Search, Tabs, matches, useData } from "@/components/ui";
import { downloadCsv } from "@/lib/csv";
import { customerOf, money, sameMonth, stage } from "@/lib/derive";
import { gbp, plainDay, todayISO } from "@/lib/format";

type Filter = "all" | "received" | "pending";

export default function PaymentsPage() {
  const db = useData();
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [recording, setRecording] = useState(false);
  const t = todayISO();

  const rows = [...db.payments]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((p) => {
      const b = db.bookings.find((x) => x.reference === p.reference);
      return { p, name: b ? customerOf(db, b.customerId)?.fullName ?? "" : "" };
    });
  const shown = rows.filter(({ p, name }) => (filter === "all" || p.status === filter) && matches(q, p.reference, name, p.kind, p.method));

  const received = db.payments.filter((p) => p.status === "received" && p.kind !== "Deposit refund" && sameMonth(p.date, t)).reduce((s, p) => s + p.amount, 0);
  const refunds = db.payments.filter((p) => p.kind === "Deposit refund" && sameMonth(p.date, t)).reduce((s, p) => s + p.amount, 0);
  const live = db.bookings.filter((b) => b.status === "confirmed" && stage(b, t) !== "returned");
  const outstanding = live.reduce((s, b) => s + money(db, b).balance, 0);
  const held = db.bookings.filter((b) => b.depositStatus === "held");
  const deposits = held.reduce((s, b) => s + money(db, b).deposit, 0);

  return (
    <>
      <PageHead
        title="Payments"
        intro="Money in, balances still to collect and deposits you're holding."
        actions={<>
          <button className="btn" type="button" onClick={() => downloadCsv(`payments-${t}`, ["Date", "Reference", "Customer", "Description", "Method", "Amount", "Status"],
            shown.map(({ p, name }) => [p.date, p.reference, name, p.kind, p.method, p.kind === "Deposit refund" ? -p.amount : p.amount, p.status]))}><Download /> Export statement</button>
          <button className="btn btn-primary" type="button" onClick={() => setRecording(true)}><Plus /> Record payment</button>
        </>}
      />
      <Figs items={[
        { label: "Received this month", value: gbp(received) },
        { label: "Outstanding", value: gbp(outstanding), note: "balances on live hires" },
        { label: "Deposits held", value: gbp(deposits), note: `${held.length} hires` },
        { label: "Refunded this month", value: gbp(refunds) },
      ]} />
      <div className="toolbar">
        <Tabs label="Show payments" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: rows.length },
          { value: "received", label: "Received", count: rows.filter((r) => r.p.status === "received").length },
          { value: "pending", label: "Pending", count: rows.filter((r) => r.p.status === "pending").length },
        ]} />
        <Search label="Search reference or name…" value={q} onChange={setQ} />
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead><tr><th>Date</th><th>Booking</th><th>Description</th><th>Method</th><th className="r">Amount</th><th>Status</th></tr></thead>
          <tbody>
            {shown.length ? shown.map(({ p, name }) => (
              <tr key={p.id}>
                <td>{plainDay(p.date)}</td>
                <td><Link href={`/bookings/${p.reference}`}><b>{p.reference}</b></Link><span className="sub">{name}</span></td>
                <td>{p.kind}</td>
                <td>{p.method}</td>
                <td className="r">{gbp(p.kind === "Deposit refund" ? -p.amount : p.amount)}</td>
                <td>{p.status === "received" ? <span className="tag ok">Received</span> : <span className="stack" style={{ gap: 6 }}><span className="tag warn">Pending</span><MarkReceived id={p.id} /></span>}</td>
              </tr>
            )) : <tr className="empty-row"><td colSpan={6}>No payments match.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="t-foot">Showing {shown.length} of {rows.length} payments. Refunds are shown as negative amounts.</p>
      <RecordPaymentDialog open={recording} onClose={() => setRecording(false)} />
    </>
  );
}
