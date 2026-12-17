import type { Metadata } from "next";
import { Suspense } from "react";
import { DamageReport } from "./DamageReport";

export const metadata: Metadata = { title: "Damage report" };

export default function ReportPage({ params }: PageProps<"/bookings/[ref]/report">) {
  return <Suspense fallback={<p className="loading">Loading…</p>}><DamageReport params={params} /></Suspense>;
}
