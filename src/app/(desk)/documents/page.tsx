import { Suspense } from "react";
import { DocumentsView } from "./DocumentsView";

export default function DocumentsPage() {
  return <Suspense fallback={<p className="loading">Loading documents…</p>}><DocumentsView /></Suspense>;
}
