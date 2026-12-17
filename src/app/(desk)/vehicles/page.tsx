"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, Plus } from "@/components/Icons";
import { PageHead, Reg, Tabs, VehicleTag, useData } from "@/components/ui";
import { downloadCsv } from "@/lib/csv";
import { customerOf, stage, vehicleStatus } from "@/lib/derive";
import { prepOf } from "@/lib/prep";
import { firstName, gbp, miles, shortDay, todayISO } from "@/lib/format";
import type { VehicleStatus } from "@/lib/types";

export default function VehiclesPage() {
  const db = useData();
  const [filter, setFilter] = useState<"all" | VehicleStatus>("all");
  const t = todayISO();
  const rows = db.vehicles.map((v) => {
    const own = db.bookings.filter((b) => b.vanSlug === v.slug && b.status === "confirmed");
    const out = own.find((b) => stage(b, t) === "on_hire");
    const next = own.filter((b) => b.from > t).sort((a, b) => a.from.localeCompare(b.from))[0];
    return { v, status: vehicleStatus(db, v, t), out, next };
  });
  const count = (s: VehicleStatus) => rows.filter((r) => r.status === s).length;
  const shown = rows.filter((r) => filter === "all" || r.status === filter);
  const who = (id: string) => firstName(customerOf(db, id)?.fullName ?? "");

  return (
    <>
      <PageHead
        title="Vehicles"
        intro={`${rows.length} campers in the fleet. Edit details, prices, photos and availability.`}
        actions={<>
          <button className="btn" type="button" onClick={() => downloadCsv(`vehicles-${t}`, ["Name", "Registration", "Type", "Status", "Sleeps", "Seats", "Transmission", "Mileage", "Next service", "Price per night", "Deposit"],
            shown.map(({ v, status }) => [v.name, v.registration, v.category, status, v.berths, v.seats, v.transmission, v.mileage, v.nextService, v.pricePerNight, v.deposit]))}><Download /> Export</button>
          <Link className="btn btn-primary" href="/vehicles/new"><Plus /> Add vehicle</Link>
        </>}
      />
      <div className="toolbar">
        <Tabs label="Show vehicles" value={filter} onChange={setFilter} options={[
          { value: "all", label: "All", count: rows.length },
          { value: "available", label: "Available", count: count("available") },
          { value: "on_hire", label: "On hire", count: count("on_hire") },
          { value: "in_prep", label: "In prep", count: count("in_prep") },
          { value: "off_road", label: "Off road", count: count("off_road") },
        ]} />
      </div>
      <div className="grid-3">
        {shown.map(({ v, status, out, next }) => (
          <article key={v.slug} className="veh-card sticker">
            <div className="veh-img">
              {/* eslint-disable-next-line @next/next/no-img-element -- photos can be uploaded data URLs */}
              {v.photo ? <img src={v.photo} alt="" /> : null}
              <VehicleTag status={status} />
            </div>
            <div className="veh-body">
              <p><Reg value={v.registration} /> <span className="veh-meta">{miles(v.mileage)}</span> {prepOf(v).status === "dirty" ? <Link className="tag bad" href={`/prep/${v.slug}`}>Dirty</Link> : <span className="tag ok">Ready</span>}</p>
              <h2>{v.name}</h2>
              <p className="veh-meta">{v.category} · {v.transmission} · sleeps {v.berths} · {v.seats} seats</p>
              <p><b>{gbp(v.pricePerNight)}</b> <span className="veh-meta">per night standard{Object.keys(v.prices ?? {}).some((d) => d >= t) ? " · seasonal prices set" : ""}</span></p>
              <p className="veh-meta">
                {out ? `On hire until ${shortDay(out.to)} · ${who(out.customerId)}` : next ? `Next hire ${shortDay(next.from)} · ${who(next.customerId)}` : "No hires booked"}
              </p>
              <div className="veh-foot">
                <Link className="btn btn-sm btn-primary" href={`/vehicles/${v.slug}`}>Edit vehicle</Link>
                <Link className="btn btn-sm" href={`/vehicles/${v.slug}#dates`}>Dates</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
      {!shown.length && <p className="muted">No vehicles with that status.</p>}
    </>
  );
}
