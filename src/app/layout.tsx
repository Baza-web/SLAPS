import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SLAPS — SLAAPS Membership System",
  description: "Membership, dues, and committee management for SLAAPS.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
