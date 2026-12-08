import type { Metadata } from "next";
import { Figtree, Fraunces } from "next/font/google";
import "@/styles/base.css";
import "@/styles/admin.css";
import "@/styles/print.css";

const fraunces = Fraunces({ subsets: ["latin"], axes: ["opsz"], variable: "--font-fraunces", display: "swap" });
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Hire desk | The Camper Co", template: "%s | Hire desk" },
  robots: { index: false, follow: false },
  icons: { icon: "/logo.webp" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${fraunces.variable} ${figtree.variable}`}>
      <body>{children}</body>
    </html>
  );
}
