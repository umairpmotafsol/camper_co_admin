"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { markNoticesRead } from "@/lib/actions";
import { NOTICE_LABEL, ago, unreadNotices, type Notice } from "@/lib/notifications";
import { Bell as BellIcon } from "./Icons";
import { useData } from "./ui";

/** How many notifications the bell's list shows before "View all". */
const SHOWN = 5;

export function NoticeItem({ n, onOpen }: { n: Notice; onOpen?: () => void }) {
  return (
    <Link className="nt" href={n.href} data-kind={n.kind} onClick={() => { markNoticesRead([n.id]); onOpen?.(); }}>
      <span className="nt-kind">{NOTICE_LABEL[n.kind]}</span>
      <b>{n.title}</b>
      <span className="nt-detail">{n.detail}</span>
      <span className="nt-at">{ago(n.at)}</span>
    </Link>
  );
}

/** The bell in the top bar: the newest unread notifications, mark all as read, and a link to the full list. */
export function Bell() {
  const db = useData();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const unread = unreadNotices(db);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <div className="bell" ref={box}>
      <button className="bell-btn" type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}
        aria-label={unread.length ? `Notifications, ${unread.length} unread` : "Notifications"}>
        <BellIcon size={18} />
        {unread.length > 0 && <span className="bell-count" aria-hidden="true">{unread.length > 99 ? "99+" : unread.length}</span>}
      </button>
      {open && (
        <div className="bell-pop" id={id} role="region" aria-label="Notifications">
          <div className="bell-head">
            <h2>Notifications</h2>
            {unread.length > 0 && <button className="link-btn" type="button" onClick={() => markNoticesRead(unread.map((n) => n.id))}>Mark all as read</button>}
          </div>
          {unread.length ? (
            <ul className="nt-list">
              {unread.slice(0, SHOWN).map((n) => <li key={n.id}><NoticeItem n={n} onOpen={() => setOpen(false)} /></li>)}
            </ul>
          ) : <p className="bell-empty">You&apos;re all caught up.</p>}
          <Link className="bell-foot" href="/notifications" onClick={() => setOpen(false)}>
            View all{unread.length > SHOWN ? ` ${unread.length} notifications` : ""}
          </Link>
        </div>
      )}
    </div>
  );
}
