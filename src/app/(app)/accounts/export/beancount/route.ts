import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { AccountType } from "@prisma/client";

// Beancount requires each root account to be exactly one of these five words.
// Our own Account.code already follows this convention (see the `accounting`
// skill), but a tenant could in principle type something else in Hierarchy's
// Chart of Accounts form — normalize defensively so the export always parses.
const ROOT_BY_TYPE: Record<AccountType, string> = {
  ASSET: "Assets",
  LIABILITY: "Liabilities",
  EQUITY: "Equity",
  INCOME: "Income",
  EXPENSE: "Expenses",
};

// Beancount account name segments: must start with a capital letter and
// contain only letters, digits, and hyphens — no spaces or punctuation.
function sanitizeSegment(segment: string): string {
  const cleaned = segment.replace(/[^A-Za-z0-9-]/g, "");
  if (!cleaned) return "X";
  return cleaned[0].toUpperCase() + cleaned.slice(1);
}

function toBeancountAccount(code: string, type: AccountType): string {
  const segments = code.split(":").filter(Boolean);
  const rest = segments.slice(1).map(sanitizeSegment);
  return [ROOT_BY_TYPE[type], ...rest].join(":");
}

function fmtAmount(n: number): string {
  const sign = n < 0 ? "-" : "";
  return `${sign}${Math.abs(n).toFixed(2)}`;
}

export async function GET(request: NextRequest) {
  // A Route Handler, unlike a page or server action — next/navigation's
  // redirect() isn't meant for this context, so the session check and its
  // redirect are both done directly here instead of via requireSession().
  const session = await getSession();
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const [accounts, entries] = await Promise.all([
    db.account.findMany({ where: { organizationId: session.organizationId } }),
    db.journalEntry.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { date: "asc" },
      include: { postings: { include: { account: true } } },
    }),
  ]);

  const beancountNameById = new Map(accounts.map((a) => [a.id, toBeancountAccount(a.code, a.type)]));

  // A beancount account needs an `open` directive dated before its first use.
  // The day before the earliest transaction covers every account at once.
  const earliestDate = entries.length > 0 ? entries[0].date : new Date();
  const openDate = new Date(earliestDate);
  openDate.setDate(openDate.getDate() - 1);
  const openDateStr = openDate.toISOString().slice(0, 10);

  const uniqueAccountNames = Array.from(new Set(beancountNameById.values())).sort();

  const lines: string[] = [];
  lines.push(`; ${session.organizationName} — exported from SLAPS on ${new Date().toISOString().slice(0, 10)}`);
  lines.push("; Beancount-syntax ledger: a portable copy of the books for an external");
  lines.push("; auditor, git diffing year over year, or loading into fava.");
  lines.push("");

  for (const name of uniqueAccountNames) {
    lines.push(`${openDateStr} open ${name}`);
  }
  lines.push("");

  for (const entry of entries) {
    const dateStr = entry.date.toISOString().slice(0, 10);
    const desc = entry.description.replace(/"/g, "'");
    lines.push(`${dateStr} * "${desc}"`);
    for (const p of entry.postings) {
      const name = beancountNameById.get(p.accountId) ?? toBeancountAccount(p.account.code, p.account.type);
      lines.push(`  ${name.padEnd(36)} ${fmtAmount(Number(p.amount))} LKR`);
    }
    lines.push("");
  }

  const content = lines.join("\n");
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="ledger-${date}.beancount"`,
    },
  });
}
