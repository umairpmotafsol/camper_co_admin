import { Suspense } from "react";
import { BookingDetail } from "./BookingDetail";

export default function BookingPage({ params }: PageProps<"/bookings/[ref]">) {
  return <Suspense fallback={<p className="loading">Loading booking…</p>}><BookingDetail params={params} /></Suspense>;
}
