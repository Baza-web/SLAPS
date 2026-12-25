"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { ListIcon, XIcon } from "@phosphor-icons/react/dist/ssr";
import { Mark, MenuBody } from "@/components/sidebar";
import type { SessionPayload } from "@/lib/auth";

/** The phone's top bar. Its menu holds every page the side menu has. */
export function MobileNav({ session }: { session: SessionPayload }) {
  const menu = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  useEffect(() => menu.current?.close(), [pathname]);

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-2 border-brand-600 bg-ink py-2 pl-5 pr-2 print:hidden md:hidden">
      <Mark organization={session.organizationName} />
      <button type="button" onClick={() => menu.current?.showModal()} className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 text-sm font-medium text-white hover:bg-white/10">
        <ListIcon size={22} /> Menu
      </button>
      <dialog
        ref={menu}
        aria-label="Menu"
        onClick={(e) => {
          if (e.target === menu.current || (e.target as HTMLElement).closest("a")) menu.current?.close();
        }}
        className="m-0 ml-auto h-dvh max-h-none w-[min(320px,88vw)] bg-ink p-0 backdrop:bg-black/60"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between py-3 pl-6 pr-2">
            <Mark organization={session.organizationName} />
            <button type="button" aria-label="Close" onClick={() => menu.current?.close()} className="grid h-11 w-11 place-items-center rounded-lg text-white hover:bg-white/10">
              <XIcon size={22} />
            </button>
          </div>
          <MenuBody session={session} />
        </div>
      </dialog>
    </header>
  );
}
