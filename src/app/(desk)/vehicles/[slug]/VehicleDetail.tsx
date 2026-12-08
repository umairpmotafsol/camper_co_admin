"use client";

import Link from "next/link";
import { use } from "react";
import { BlockCalendar } from "@/components/BlockCalendar";
import { PageHead, Reg, VehicleTag, useData } from "@/components/ui";
import { VehicleForm } from "@/components/VehicleForm";
import { saveVehicle, vehicleFields } from "@/lib/actions";
import { vehicleStatus } from "@/lib/derive";
import { miles, plainDay, todayISO } from "@/lib/format";

export function VehicleDetail({ params }: { params: Promise<{ slug: string }> }) {
  const slug = use(params).slug;
  const db = useData();
  const v = db.vehicles.find((x) => x.slug === slug);
  if (!v) return <PageHead title="Vehicle not found" back={{ href: "/vehicles", label: "All vehicles" }} />;
  const t = todayISO();
  const status = vehicleStatus(db, v, t);
  const upcoming = db.bookings.filter((b) => b.vanSlug === v.slug && b.status === "confirmed" && b.from > t).length;
  const blocked = v.blockedDates.filter((d) => d >= t).length;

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
        extra={
          <section className="panel sticker" id="dates" aria-labelledby="av-title">
            <div className="panel-head"><h2 id="av-title">Availability</h2><Link className="panel-link" href="/availability">Whole fleet view</Link></div>
            <p className="muted" style={{ marginBottom: 12 }}>Block dates for servicing, repairs or owner use. Blocked dates can&apos;t be booked on the website.</p>
            <BlockCalendar vehicle={v} />
          </section>
        }
        aside={
          <section className="panel sticker" aria-labelledby="glance-title">
            <h2 id="glance-title" style={{ marginBottom: 12 }}>At a glance</h2>
            <dl className="dl">
              <dt>Upcoming hires</dt><dd>{upcoming}</dd>
              <dt>Blocked dates</dt><dd>{blocked}</dd>
              <dt>Next service</dt><dd>{plainDay(v.nextService)}</dd>
              <dt>Mileage</dt><dd>{miles(v.mileage)}</dd>
            </dl>
          </section>
        }
      />
    </>
  );
}
