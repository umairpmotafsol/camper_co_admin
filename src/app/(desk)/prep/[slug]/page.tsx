import type { Metadata } from "next";
import { Suspense } from "react";
import { PrepChecklist } from "./PrepChecklist";

export const metadata: Metadata = { title: "Prep" };

export default function PrepVanPage({ params }: PageProps<"/prep/[slug]">) {
  return <Suspense fallback={<p className="loading">Loading…</p>}><PrepChecklist params={params} /></Suspense>;
}
