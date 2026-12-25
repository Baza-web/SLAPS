"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/accounts", label: "Chart of Accounts" },
  { href: "/accounts/entries", label: "Journal Entries" },
  { href: "/accounts/balance-sheet", label: "Balance Sheet" },
  { href: "/accounts/income-statement", label: "Income & Expenditure" },
  { href: "/accounts/budget", label: "Budget" },
];

export function AccountsNav() {
  const pathname = usePathname();

  return (
    <div className="flex gap-6 overflow-x-auto border-b border-slate-200 print:hidden">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`-mb-px flex min-h-[44px] items-center whitespace-nowrap border-b-2 text-sm font-medium transition-colors ${
              active ? "border-brand-500 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
