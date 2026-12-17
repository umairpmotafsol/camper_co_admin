import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingsView } from "./BookingsView";

export const metadata: Metadata = { title: "Bookings" };

export default function BookingsPage() {
  return <Suspense fallback={<p className="loading">Loading bookings…</p>}><BookingsView /></Suspense>;
}
