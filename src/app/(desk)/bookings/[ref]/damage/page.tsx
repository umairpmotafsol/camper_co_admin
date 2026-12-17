import type { Metadata } from "next";
import { Suspense } from "react";
import { DamageSheetView } from "./DamageSheetView";

export const metadata: Metadata = { title: "Out & in sheets" };

export default function DamagePage({ params }: PageProps<"/bookings/[ref]/damage">) {
  return <Suspense fallback={<p className="loading">Loading…</p>}><DamageSheetView params={params} /></Suspense>;
}
