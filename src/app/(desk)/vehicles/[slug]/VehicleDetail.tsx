"use client";

import Link from "next/link";
import { use } from "react";
import { BlockCalendar } from "@/components/BlockCalendar";
import { PriceCalendar, priceRuns } from "@/components/PriceCalendar";
import { PageHead, Reg, VehicleTag, useData } from "@/components/ui";
import { VehicleForm } from "@/components/VehicleForm";
import { saveVehicle, vehicleFields } from "@/lib/actions";
import { vehicleStatus } from "@/lib/derive";
import { gbp, miles, plainDay, shortDay, todayISO } from "@/lib/format";

export function VehicleDetail({ params }: { params: Promise<{ slug: string }> }) {
  const slug = use(params).slug;
  const db = useData();
  const v = db.vehicles.find((x) => x.slug === slug);
  if (!v) return <PageHead title="Vehicle not found" back={{ href: "/vehicles", label: "All vehicles" }} />;
  const t = todayISO();
  const status = vehicleStatus(db, v, t);
  const upcoming = db.bookings.filter((b) => b.vanSlug === v.slug && b.status === "confirmed" && b.from > t).length;
  const blocked = v.blockedDates.filter((d) => d >= t).length;
  const runs = priceRuns(v, t);

  return (
    <>
      <PageHead
        back={{ href: "/vehicles", label: "All vehicles" }}
        title={`Edit ${v.name}`}
        intro={`${v.category} · ${v.transmission} · ${v.seats} seats`}
        tags={<><Reg value={v.registration} /><VehicleTag status={status} /></>}
      />
      <VehicleForm
        key={v.slug}
        initial={vehicleFields(v)}
        onHire={status === "on_hire"}
        submitLabel="Save changes"
        onSubmit={(f) => saveVehicle(v.slug, f)}
        onDiscard={() => {}}
        extra={<>
          <section className="panel sticker" id="prices" aria-labelledby="price-title">
            <div className="panel-head"><h2 id="price-title">Prices by date</h2></div>
            <p className="muted" style={{ marginBottom: 12 }}>Every date uses the standard {gbp(v.pricePerNight)} a night unless you give it its own price. New bookings add up the price of each night; bookings already made keep their price.</p>
            <PriceCalendar vehicle={v} />
          </section>
          <section className="panel sticker" id="dates" aria-labelledby="av-title">
            <div className="panel-head"><h2 id="av-title">Availability</h2><Link className="panel-link" href="/availability">Whole fleet view</Link></div>
            <p className="muted" style={{ marginBottom: 12 }}>Block dates for servicing, repairs or owner use. Blocked dates can&apos;t be booked on the website.</p>
            <BlockCalendar vehicle={v} />
          </section>
        </>}
        aside={
          <section className="panel sticker" aria-labelledby="glance-title">
            <h2 id="glance-title" style={{ marginBottom: 12 }}>At a glance</h2>
            <dl className="dl">
              <dt>Upcoming hires</dt><dd>{upcoming}</dd>
              <dt>Blocked dates</dt><dd>{blocked}</dd>
              <dt>Next service</dt><dd>{plainDay(v.nextService)}</dd>
              <dt>Mileage</dt><dd>{miles(v.mileage)}</dd>
            </dl>
            <h3 className="aside-sub">Price changes ahead</h3>
            {runs.length ? (
              <ul className="rows price-runs">
                {runs.slice(0, 8).map((r) => (
                  <li key={r.from}><span>{r.from === r.to ? shortDay(r.from) : `${shortDay(r.from)} to ${shortDay(r.to)}`}</span><b>{gbp(r.price)}</b></li>
                ))}
              </ul>
            ) : <p className="muted">None. Every date is {gbp(v.pricePerNight)} a night.</p>}
            {runs.length > 8 && <p className="muted">And {runs.length - 8} more. See the calendar.</p>}
          </section>
        }
      />
    </>
  );
}
