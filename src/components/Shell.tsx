"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut, useSession } from "@/lib/auth";
import { useDB } from "@/lib/store";
import { Close, Menu } from "./Icons";

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/** Sidebar, sign-in gate and the work area. Nothing renders until the team is signed in. */
export function Shell({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const db = useDB();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (session && session !== "signed-in") router.replace("/login");
  }, [session, router]);

  if (session !== "signed-in" || !db) return <p className="loading" style={{ padding: 40 }}>Loading the hire desk…</p>;

  const requests = db.bookings.filter((b) => b.status === "pending").length;
  const toReview = db.documents.filter((d) => d.status === "to_review").length;
  const newEnquiries = db.enquiries.filter((e) => e.status === "new").length;

  const groups = [
    { title: "Overview", items: [{ href: "/", label: "Dashboard" }] },
    { title: "Hire desk", items: [{ href: "/bookings", label: "Bookings", badge: requests }, { href: "/customers", label: "Customers" }, { href: "/enquiries", label: "Enquiries", badge: newEnquiries }] },
    { title: "Fleet", items: [{ href: "/vehicles", label: "Vehicles" }, { href: "/availability", label: "Availability" }] },
    { title: "Records", items: [{ href: "/payments", label: "Payments" }, { href: "/documents", label: "Documents", badge: toReview }] },
  ];
  const current = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(href + "/"));

  return (
    <div className="shell">
      <div className="topbar">
        <Image src="/logo.webp" alt="The Camper Co" width={105} height={28} />
        <button className="btn btn-sm" type="button" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(!open)}>
          {open ? <Close /> : <Menu />} Menu
        </button>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={"side" + (open ? " is-open" : "")} id="sidebar">
        <Link className="side-logo" href="/" onClick={() => setOpen(false)}>
          <Image src="/logo.webp" alt="The Camper Co" width={120} height={32} />
          <span>Hire desk</span>
        </Link>
        <nav aria-label="Hire desk">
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
          <button className="link-btn" type="button" onClick={() => { signOut(); router.replace("/login"); }}>Sign out</button>
        </div>
      </aside>
      <main className="main" id="main">{children}</main>
    </div>
  );
}
