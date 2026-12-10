import { Suspense } from "react";
import { CustomersView } from "./CustomersView";

export default function CustomersPage() {
  return <Suspense fallback={<p className="loading">Loading customers…</p>}><CustomersView /></Suspense>;
}
