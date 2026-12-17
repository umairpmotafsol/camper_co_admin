"use client";

import { useRouter } from "next/navigation";
import { Reg } from "./ui";

export type PillTone = "ok" | "warn" | "bad" | "dark" | "plain";

/** A booking as a card, for phones: plate and status first, then who and how much, then when.
    Tapping the card opens the booking; buttons inside it do their own thing. */
export function BookingCard({ href, plate, pill, tone = "plain", name, amount, amountDue, sub, when, whenAlert, tags, actions }: {
  href: string;
  plate?: string;
  pill: string;
  tone?: PillTone;
  name: string;
  amount: string;
  amountDue?: boolean;
  sub: string;
  when: string;
  whenAlert?: boolean;
  tags?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <article className="m-card" onClick={(e) => { if (!(e.target as HTMLElement).closest("a, button")) router.push(href); }}>
      <div className="m-top">
        {plate ? <Reg value={plate} /> : <span />}
        <span className={`m-pill is-${tone}`}><span className="dot" aria-hidden="true" />{pill}</span>
      </div>
      <div className="m-row">
        <a className="m-name" href={href} onClick={(e) => { e.preventDefault(); router.push(href); }}>{name}</a>
        <b className={amountDue ? "m-due" : undefined}>{amount}</b>
      </div>
      <div className="m-row m-sub"><span>{sub}</span><span className={whenAlert ? "m-alert" : undefined}>{when}</span></div>
      {tags && <div className="m-tags">{tags}</div>}
      {actions && <div className="m-actions">{actions}</div>}
    </article>
  );
}
