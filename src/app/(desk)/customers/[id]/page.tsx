import { Suspense } from "react";
import { CustomerDetail } from "./CustomerDetail";

export default function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  return <Suspense fallback={<p className="loading">Loading customer…</p>}><CustomerDetail params={params} /></Suspense>;
}
