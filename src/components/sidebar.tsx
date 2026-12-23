"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  SquaresFourIcon,
  UsersIcon,
  IdentificationCardIcon,
  UsersThreeIcon,
  KanbanIcon,
  CalendarCheckIcon,
  WalletIcon,
  ReceiptIcon,
  MoneyIcon,
  HandshakeIcon,
  SignOutIcon,
  GlobeHemisphereWestIcon,
  CrownIcon,
  MapPinLineIcon,
  SlidersHorizontalIcon,
  UserGearIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react/dist/ssr";
import { logout } from "@/app/(app)/actions";
import type { SessionPayload } from "@/lib/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: SquaresFourIcon },
  { href: "/team", label: "Our Team", icon: IdentificationCardIcon },
  { href: "/presidency", label: "Presidency", icon: CrownIcon },
  { href: "/members", label: "Members", icon: UsersIcon },
  { href: "/groups", label: "Groups", icon: UsersThreeIcon },
  { href: "/projects", label: "Projects & Tasks", icon: KanbanIcon },
  { href: "/events", label: "Events", icon: CalendarCheckIcon },
  { href: "/attendance", label: "Attendance", icon: MapPinLineIcon },
  { href: "/dues", label: "Dues", icon: ReceiptIcon },
  { href: "/accounts", label: "Accounts", icon: WalletIcon },
  { href: "/expenses", label: "Expenses", icon: MoneyIcon },
  { href: "/federation", label: "ASA Federation", icon: HandshakeIcon },
] as const;

const ADMIN_NAV = [
  { href: "/hierarchy", label: "Hierarchy", icon: SlidersHorizontalIcon },
  { href: "/users", label: "Staff Accounts", icon: UserGearIcon },
] as const;

const SUPER_ADMIN_NAV = [
  { href: "/platform", label: "Platform", icon: GlobeHemisphereWestIcon },
] as const;

export function Sidebar({ session }: { session: SessionPayload }) {
  const pathname = usePathname();
  const isAdmin = session.role === "ADMIN" || session.role === "SUPER_ADMIN";
  const nav = [
    ...NAV,
    ...(isAdmin ? ADMIN_NAV : []),
    ...(session.role === "SUPER_ADMIN" ? SUPER_ADMIN_NAV : []),
  ];

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white print:hidden md:flex">
      <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-sm font-bold text-white">
          SL
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-900">SLAPS</p>
          <p className="truncate text-xs text-slate-500">{session.organizationName}</p>
        </div>
      </div>

      <form action="/search" className="relative px-3 pt-3">
        <MagnifyingGlassIcon className="pointer-events-none absolute left-6 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
        <input
          type="text"
          name="q"
          placeholder="Search…"
          className="w-full rounded-md border border-slate-300 py-1.5 pl-8 pr-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </form>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {nav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-brand-50 text-brand-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon size={18} weight={active ? "fill" : "regular"} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center justify-between rounded-lg px-3 py-2">
          <Link href="/account" className="min-w-0 hover:opacity-80">
            <p className="truncate text-sm font-medium text-slate-900">{session.name}</p>
            <p className="truncate text-xs text-slate-500">{session.role}</p>
          </Link>
          <form action={logout}>
            <button
              type="submit"
              title="Sign out"
              aria-label="Sign out"
              className="rounded-md p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <SignOutIcon size={18} />
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
