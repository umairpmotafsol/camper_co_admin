"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ID_LABEL, READY_LABEL, STAGE_LABEL, VEHICLE_STATUS_LABEL, type IdStatus, type Readiness, type Stage } from "@/lib/derive";
import { gbp, initials } from "@/lib/format";
import { useDB } from "@/lib/store";
import type { DB, VehicleStatus } from "@/lib/types";
import { ArrowLeft } from "./Icons";

/** The store, once the shell has loaded it. Only used below <Shell>. */
export function useData(): DB {
  const db = useDB();
  if (!db) throw new Error("The admin data isn't loaded yet.");
  return db;
}

export function PageHead({ title, intro, back, actions, tags }: { title: React.ReactNode; intro?: React.ReactNode; back?: { href: string; label: string }; actions?: React.ReactNode; tags?: React.ReactNode }) {
  return (
    <>
      {back && <Link className="crumb" href={back.href}><ArrowLeft /> {back.label}</Link>}
      <header className="head">
        <div>
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
          {tags && <div className="head-tags">{tags}</div>}
        </div>
        {actions && <div className="actions">{actions}</div>}
      </header>
    </>
  );
}

/** Headline figures. With href a figure opens its list; "alert" marks one that needs attention. */
export function Figs({ items }: { items: { label: string; value: React.ReactNode; note?: string; href?: string; alert?: boolean }[] }) {
  return (
    <dl className="figs" style={{ "--n": items.length } as React.CSSProperties}>
      {items.map((f) => (
        <div key={f.label} className={[f.href && "has-link", f.alert && "is-alert"].filter(Boolean).join(" ") || undefined}>
          <dt>{f.label}</dt><dd>{f.value}</dd>{f.note && <small>{f.note}</small>}
          {f.href && <a className="fig-link" href={f.href} aria-label={`${f.label}: ${typeof f.value === "string" || typeof f.value === "number" ? f.value : ""}. Show the list`} />}
        </div>
      ))}
    </dl>
  );
}

export function Tabs<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" className="chip" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label} {o.count != null && <span className="count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Search({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <input className="search" type="search" placeholder={label} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} />;
}

export const matches = (q: string, ...fields: (string | undefined)[]) => {
  const needle = q.trim().toLowerCase();
  return !needle || fields.some((f) => f?.toLowerCase().includes(needle));
};

export function Who({ name, sub }: { name: string; sub?: React.ReactNode }) {
  return (
    <span className="who">
      <span className="av" aria-hidden="true">{initials(name)}</span>
      <span><b>{name}</b>{sub && <span className="sub">{sub}</span>}</span>
    </span>
  );
}

export const Reg = ({ value }: { value: string }) => <span className="reg">{value}</span>;

export function StageTag({ stage }: { stage: Stage }) {
  const tone = { upcoming: "", on_hire: "dark", returned: "muted", cancelled: "bad" }[stage];
  return <span className={`tag ${tone}`}>{STAGE_LABEL[stage]}</span>;
}
export function IdTag({ status }: { status: IdStatus }) {
  return <span className={`tag ${{ checked: "ok", review: "warn", missing: "bad" }[status]}`}>{ID_LABEL[status]}</span>;
}
export function PayTag({ balance, paid }: { balance: number; paid: number }) {
  if (balance === 0) return <span className="tag ok">Paid</span>;
  return <span><span className={`tag ${paid ? "warn" : "bad"}`}>{paid ? "Part paid" : "Unpaid"}</span><span className="due">{gbp(balance)} due</span></span>;
}
export function ReadyTag({ value }: { value: Readiness }) {
  return <span className={`tag ${{ ready: "ok", almost: "warn", not: "bad" }[value]}`}>{READY_LABEL[value]}</span>;
}
export function VehicleTag({ status }: { status: VehicleStatus }) {
  return <span className={`tag ${{ available: "ok", on_hire: "dark", in_prep: "warn", off_road: "bad" }[status]}`}>{VEHICLE_STATUS_LABEL[status]}</span>;
}

export function Field({ id, label, error, help, children, className }: { id: string; label: string; error?: string; help?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={["field", error && "has-error", className].filter(Boolean).join(" ")}>
      <label htmlFor={id}>{label}</label>
      {children}
      {help && <p className="help">{help}</p>}
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}

/** A native dialog for short tasks. Opens when `open` is true. */
export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="dlg" onClose={onClose} aria-label={title}>
      {open && <div className="dlg-body"><h2>{title}</h2>{children}</div>}
    </dialog>
  );
}

/** Rows that open a record when clicked, while keeping a real link in the first cell for keyboards. */
export function rowLink(router: { push: (href: string) => void }, href: string) {
  return {
    className: "is-link",
    onClick: (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("a, button, input, select")) return;
      router.push(href);
    },
  };
}
