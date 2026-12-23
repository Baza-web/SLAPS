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
} from "@phosphor-icons/react/dist/ssr";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: SquaresFourIcon },
  { href: "/team", label: "Our Team", icon: IdentificationCardIcon },
  { href: "/members", label: "Members", icon: UsersIcon },
  { href: "/groups", label: "Groups", icon: UsersThreeIcon },
  { href: "/projects", label: "Projects & Tasks", icon: KanbanIcon },
  { href: "/events", label: "Events", icon: CalendarCheckIcon },
  { href: "/accounts", label: "Accounts", icon: WalletIcon },
] as const;

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 print:hidden md:hidden">
      {NAV.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex flex-shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
              active ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            <Icon size={14} weight={active ? "fill" : "regular"} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
