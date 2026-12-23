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
    <div className="flex flex-wrap gap-1 border-b border-slate-200 pb-3 print:hidden">
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              active ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
