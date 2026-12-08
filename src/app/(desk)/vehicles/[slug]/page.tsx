import { Suspense } from "react";
import { VehicleDetail } from "./VehicleDetail";

export default function VehiclePage({ params }: PageProps<"/vehicles/[slug]">) {
  return <Suspense fallback={<p className="loading">Loading vehicle…</p>}><VehicleDetail params={params} /></Suspense>;
}
