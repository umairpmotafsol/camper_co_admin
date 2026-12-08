import { Suspense } from "react";
import { NewBooking } from "./NewBooking";

export default function NewBookingPage() {
  return <Suspense fallback={<p className="loading">Loading…</p>}><NewBooking /></Suspense>;
}
