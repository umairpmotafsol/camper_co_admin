"use client";

import { useState } from "react";
import { NoticeItem } from "@/components/Bell";
import { PageHead, Tabs, useData } from "@/components/ui";
import { markNoticesRead } from "@/lib/actions";
import { BALANCE_DUE_DAYS, unreadNotices, type NoticeKind } from "@/lib/notifications";

type Filter = "all" | NoticeKind;

export default function NotificationsPage() {
  const db = useData();
  const [filter, setFilter] = useState<Filter>("all");
  const unread = unreadNotices(db);
  const shown = unread.filter((n) => filter === "all" || n.kind === filter);
  const count = (k: NoticeKind) => unread.filter((n) => n.kind === k).length;

  return (
    <>
      <PageHead
        title="Notifications"
        intro={`Overdue balances (unpaid ${BALANCE_DUE_DAYS} days before pick-up), new document uploads, new website bookings and enquiries.`}
        actions={unread.length > 0 && <button className="btn" type="button" onClick={() => markNoticesRead(unread.map((n) => n.id))}>Mark all as read</button>}
      />
      <div className="toolbar">
        <Tabs label="Show notifications" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: unread.length },
          { value: "payment", label: "Payments", count: count("payment") },
          { value: "document", label: "Documents", count: count("document") },
          { value: "booking", label: "Bookings", count: count("booking") },
          { value: "enquiry", label: "Enquiries", count: count("enquiry") },
        ]} />
      </div>
      <section className="sticker nt-page">
        {shown.length ? (
          <ul className="nt-list">
            {shown.map((n) => (
              <li key={n.id}>
                <NoticeItem n={n} />
                <button className="link-btn" type="button" onClick={() => markNoticesRead([n.id])}>Mark as read</button>
              </li>
            ))}
          </ul>
        ) : <p className="bell-empty">{unread.length ? "Nothing here." : "You're all caught up."}</p>}
      </section>
    </>
  );
}
