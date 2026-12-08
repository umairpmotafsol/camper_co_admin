import { Suspense } from "react";
import { Shell } from "@/components/Shell";

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="loading" style={{ padding: 40 }}>Loading the hire desk…</p>}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
