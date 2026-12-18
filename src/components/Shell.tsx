"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/login/actions";
import { dirtyVans } from "@/lib/prep";
import { SITE_URL } from "@/lib/site";
import { useDB, resetDemo } from "@/lib/store";
import { Bell } from "./Bell";
import { TableLabels } from "./TableLabels";
import { Clipboard, Close, Grid, Menu, SearchIcon, Sparkle } from "./Icons";

/** Sidebar, bell and the work area. src/proxy.ts sends signed-out visitors to /login before this renders. */
export function Shell({ children }: { children: React.ReactNode }) {
  const db = useDB();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const router = useRouter();

  /** A booking reference opens that booking; anything else searches the bookings list. */
  function search() {
    const term = q.trim();
    if (!term || !db) return;
    const exact = db.bookings.find((b) => b.reference.toLowerCase() === term.toLowerCase().replace(/\s+/g, ""));
    router.push(exact ? `/bookings/${exact.reference}` : `/bookings?q=${encodeURIComponent(term)}`);
    setQ("");
    setOpen(false);
  }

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
        <button className="topbar-menu" type="button" aria-label={open ? "Close the menu" : "Open the menu"} aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(!open)}>
          {open ? <Close size={20} /> : <Menu size={20} />}
        </button>
        <form className="topbar-search" role="search" onSubmit={(e) => { e.preventDefault(); search(); }}>
          <SearchIcon size={18} />
          <input type="search" aria-label="Search bookings" placeholder="Search ref, name or van" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
        </form>
        <Bell />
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
        <TableLabels />
      </main>
      <nav className="tabbar" aria-label="Quick links">
        {[
          { href: "/", label: "Dashboard", icon: <Grid size={20} /> },
          { href: "/bookings", label: "Bookings", icon: <Clipboard size={20} /> },
          { href: "/prep", label: "Prep", icon: <Sparkle size={20} />, badge: dirtyVans(db).length },
        ].map((t) => (
          <Link key={t.href} href={t.href} className="tab" aria-current={current(t.href) ? "page" : undefined}>
            <span className="tab-icon">{t.icon}{t.badge ? <span className="tab-badge">{t.badge}</span> : null}</span>{t.label}
          </Link>
        ))}
        <button type="button" className="tab" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(true)}>
          <span className="tab-icon"><Menu size={20} /></span>More
        </button>
      </nav>
    </div>
  );
}
