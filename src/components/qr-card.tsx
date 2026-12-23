import { qrDataUrl, baseUrl } from "@/lib/qr";

const KIND_LABEL: Record<"MEMBER" | "EVENT" | "GROUP" | "MEETING" | "PROJECT", string> = {
  MEMBER: "member profile",
  EVENT: "event",
  GROUP: "group roster",
  MEETING: "meeting check-in",
  PROJECT: "project",
};

// An async Server Component (not a client component — qrDataUrl needs the
// current request's host via next/headers, and the image itself is rendered
// once, server-side, as a data URL with no client JS). Shown both on-screen
// (so staff can hold a tablet up to someone) and in print (so a paper roster,
// badge, or venue sign can be scanned to open the live record).
export async function QrCard({ kind, id }: { kind: "MEMBER" | "EVENT" | "GROUP" | "MEETING" | "PROJECT"; id: string }) {
  const origin = await baseUrl();
  const scanUrl = `${origin}/qr/${kind}/${id}`;
  const dataUrl = await qrDataUrl(scanUrl);

  return (
    <div className="flex items-center gap-4 rounded-lg border border-slate-100 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={dataUrl} alt="QR code for quick access" width={96} height={96} className="shrink-0" />
      <div className="text-xs text-slate-500">
        <p className="text-sm font-medium text-slate-700">Scan for quick access</p>
        <p className="mt-1">
          Opens this {KIND_LABEL[kind]} directly — handy on a printed roster, name badge, or venue sign.
        </p>
      </div>
    </div>
  );
}
