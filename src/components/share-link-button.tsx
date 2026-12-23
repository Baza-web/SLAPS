"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

// Opens the device's own share sheet where there is one (a phone: WhatsApp,
// email, and so on — how this association already passes links around), and
// copies the link to the clipboard everywhere else.
export function ShareLinkButton({ url, title }: { url: string; title: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
      } catch {
        // Closing the share sheet rejects the promise; nothing to report.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <span className="inline-flex items-center gap-2 print:hidden">
      <Button type="button" variant="secondary" onClick={share}>
        Share link
      </Button>
      <span role="status" className="text-xs text-slate-500">
        {status === "copied" && "Link copied"}
        {status === "failed" && "Couldn't copy the link — copy it from the address bar instead."}
      </span>
    </span>
  );
}
