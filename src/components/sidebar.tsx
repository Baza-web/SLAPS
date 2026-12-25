"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MagnifyingGlassIcon, SignOutIcon } from "@phosphor-icons/react/dist/ssr";
import { logout } from "@/app/(app)/actions";
import { navFor } from "@/components/nav";
import type { SessionPayload } from "@/lib/auth";

export function Mark({ organization }: { organization: string }) {
  return (
    <div className="min-w-0">
      <p className="font-display text-2xl font-bold leading-tight tracking-wider text-white">
        SL<span className="text-brand-300">APS</span>
      </p>
      <p className="truncate text-xs text-ink-faint">{organization}</p>
    </div>
  );
}

/** Search, every page this person may open, and their account. Drawn on the dark menu. */
export function MenuBody({ session }: { session: SessionPayload }) {
  const pathname = usePathname();
  return (
    <>
      <form action="/search" className="relative px-3 pb-3">
        <MagnifyingGlassIcon className="pointer-events-none absolute left-6 top-3 text-ink-faint" size={18} />
        <input
          type="search"
          name="q"
          aria-label="Search"
          placeholder="Search…"
          className="w-full rounded-lg border border-white/20 bg-white/[.07] py-2 pl-10 pr-3 text-sm text-white placeholder:text-ink-faint focus:border-brand-300 focus:outline-none"
        />
      </form>
      <nav aria-label="Main" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
        {navFor(session.role).map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[44px] items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors md:min-h-[40px] ${
                active
                  ? "bg-white/10 text-white before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-400"
                  : "text-ink-soft hover:bg-white/[.06] hover:text-white"
              }`}
            >
              <Icon size={20} weight={active ? "fill" : "regular"} className={active ? "text-brand-300" : "text-ink-faint"} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="flex items-center justify-between gap-2 border-t border-white/10 px-6 py-3">
        <Link href="/account" className="min-w-0 hover:opacity-80">
          <p className="truncate text-sm font-medium text-white">{session.name}</p>
          <p className="truncate text-xs text-ink-faint">My account</p>
        </Link>
        <form action={logout}>
          <button type="submit" title="Sign out" aria-label="Sign out" className="grid h-11 w-11 place-items-center rounded-lg text-ink-soft hover:bg-white/10 hover:text-white">
            <SignOutIcon size={20} />
          </button>
        </form>
      </div>
    </>
  );
}

export function Sidebar({ session }: { session: SessionPayload }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-ink bg-[linear-gradient(180deg,rgba(234,184,104,.1),transparent_34%)] print:hidden md:flex">
      <div className="px-6 pb-5 pt-6">
        <Mark organization={session.organizationName} />
      </div>
      <MenuBody session={session} />
    </aside>
  );
}
