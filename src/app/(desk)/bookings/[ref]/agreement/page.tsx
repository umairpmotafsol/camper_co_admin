import type { Metadata } from "next";
import { Suspense } from "react";
import { Agreement } from "./Agreement";

export const metadata: Metadata = { title: "Hire agreement" };

export default function AgreementPage({ params }: PageProps<"/bookings/[ref]/agreement">) {
  return <Suspense fallback={<p className="loading">Loading…</p>}><Agreement params={params} /></Suspense>;
}
