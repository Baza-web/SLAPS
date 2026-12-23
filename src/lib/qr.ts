import { headers } from "next/headers";
import QRCode from "qrcode";

// Derives the deployment's own origin from the current request rather than a
// fixed env var, so a printed/shared QR code always points at whatever host
// actually served the page — correct in local dev and in production alike,
// with nothing new to configure per deployment.
export async function baseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

// A small PNG data URL — self-contained, no extra network request to render
// it, and prints cleanly (unlike an SVG `<img>` some print engines mishandle).
export async function qrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, { margin: 1, width: 240 });
}
