"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/login/actions";
import { dirtyVans } from "@/lib/prep";
import { SITE_URL } from "@/lib/site";
import { useDB, resetDemo } from "@/lib/store";
import { Bell } from "./Bell";
import { Close, Menu } from "./Icons";

/** Sidebar, bell and the work area. src/proxy.ts sends signed-out visitors to /login before this renders. */
export function Shell({ children }: { children: React.ReactNode }) {
  const db = useDB();
  const path = usePathname();
  const [open, setOpen] = useState(false);

  if (!db) return <p className="loading" style={{ padding: 40 }}>Loading admin…</p>;

  const toReview = db.documents.filter((d) => d.status === "to_review").length;
  const newEnquiries = db.enquiries.filter((e) => e.status === "new").length;

  const groups = [
    { title: "Overview", items: [{ href: "/", label: "Dashboard" }] },
    { title: "Hires", items: [{ href: "/bookings", label: "Bookings" }, { href: "/customers", label: "Customers & payments" }, { href: "/enquiries", label: "Enquiries", badge: newEnquiries }] },
    { title: "Fleet", items: [{ href: "/vehicles", label: "Vehicles" }, { href: "/prep", label: "Prep", badge: dirtyVans(db).length }, { href: "/availability", label: "Availability" }] },
    { title: "Records", items: [{ href: "/documents", label: "Documents", badge: toReview }] },
  ];
  const current = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

  return (
    <div className="shell">
      <div className="topbar">
        <Image src="/logo.webp" alt="The Camper Co" width={105} height={28} />
        <div className="topbar-end">
          <Bell />
          <button className="btn btn-sm" type="button" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(!open)}>
            {open ? <Close /> : <Menu />} Menu
          </button>
        </div>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={"side" + (open ? " is-open" : "")} id="sidebar">
        <Link className="side-logo" href="/" onClick={() => setOpen(false)}>
          <Image src="/logo.webp" alt="The Camper Co" width={120} height={32} />
          <span>Admin</span>
        </Link>
        <nav aria-label="Admin">
          {groups.map((g) => (
            <div key={g.title}>
              <h2>{g.title}</h2>
              <ul>
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link className="nav" href={i.href} aria-current={current(i.href) ? "page" : undefined} onClick={() => setOpen(false)}>
                      {i.label}
                      {"badge" in i && i.badge ? <span className="badge" aria-label={`${i.badge} waiting`}>{i.badge}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="side-foot">
          <a href={SITE_URL} target="_blank" rel="noreferrer">View public website</a>
          <button className="link-btn" type="button" onClick={() => { if (confirm("Reset the demo data? Every change made in this browser is lost.")) resetDemo(); }}>Reset demo data</button>
          <form action={signOut}><button className="link-btn" type="submit">Sign out</button></form>
        </div>
      </aside>
      <main className="main" id="main">
        <div className="main-bar"><Bell /></div>
        {children}
      </main>
    </div>
  );
}
