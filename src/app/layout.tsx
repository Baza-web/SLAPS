import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const sans = localFont({ src: "./fonts/montserrat-variable.woff2", weight: "100 900", variable: "--font-sans", display: "swap" });
const display = localFont({ src: "./fonts/cormorant-garamond-variable.woff2", weight: "300 700", variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "SLAPS — SLAAPS Membership System",
  description: "Membership, dues, and committee management for SLAAPS.",
};
export const viewport: Viewport = { themeColor: "#1c1917" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body className="bg-slate-50 font-sans text-slate-900 antialiased">{children}</body>
    </html>
  );
}
