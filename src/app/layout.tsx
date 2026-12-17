import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import "@/styles/base.css";
import "@/styles/admin.css";
import "@/styles/print.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Admin | The Camper Co", template: "%s | Admin" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={figtree.variable}>
      <body>{children}</body>
    </html>
  );
}
