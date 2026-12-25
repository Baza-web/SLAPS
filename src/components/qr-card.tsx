import { qrDataUrl, baseUrl } from "@/lib/qr";
import { ShareLinkButton } from "@/components/share-link-button";

type QrKind = "MEMBER" | "EVENT" | "GROUP" | "MEETING" | "PROJECT";

const KIND_LABEL: Record<QrKind, string> = {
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
// badge, or venue sign can be scanned to open the live record). The Share
// button hands out the same tracking link with ?via=link, so the activity
// feed can tell a shared link from a scan; it is hidden in print.
export async function QrCard({ kind, id, label }: { kind: QrKind; id: string; label: string }) {
  const origin = await baseUrl();
  const scanUrl = `${origin}/qr/${kind}/${id}`;
  const dataUrl = await qrDataUrl(scanUrl);

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-slate-100 p-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={dataUrl} alt="QR code for quick access" width={96} height={96} className="shrink-0" />
      <div className="min-w-[11rem] flex-1 text-xs text-slate-500">
        <p className="text-sm font-medium text-slate-700">Scan for quick access</p>
        <p className="mt-1">
          Opens this {KIND_LABEL[kind]} directly — handy on a printed roster, name badge, or venue sign.
          Whoever opens it still has to log in to see it.
        </p>
      </div>
      <ShareLinkButton url={`${scanUrl}?via=link`} title={label} />
    </div>
  );
}
