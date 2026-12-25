import { fmtDate } from "@/lib/dates";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, EmptyState } from "@/components/ui";
import { AccountsNav } from "@/components/accounts-nav";
import { deleteJournalEntry } from "../actions";

export default async function JournalEntriesPage() {
  const session = await requireSession();
  const entries = await db.journalEntry.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { date: "desc" },
    include: { postings: { include: { account: true } }, member: true, event: true },
  });

  return (
    <div className="space-y-6">
      <AccountsNav />
      <PageHeader
        title="Journal entries"
        description="Every double-entry transaction in the ledger."
        action={
          <Link href="/accounts/entries/new">
            <Button>+ New entry</Button>
          </Link>
        }
      />

      {entries.length === 0 ? (
        <EmptyState title="No journal entries yet" />
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <Card key={e.id} className="p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-slate-900">{e.description}</p>
                  <p className="text-xs text-slate-500">
                    {fmtDate(e.date)} · <Badge>{e.voucherType.replace(/_/g, " ")}</Badge>
                    {e.member && <> · {e.member.name}</>}
                    {e.event && <> · {e.event.name}</>}
                  </p>
                </div>
                <form action={deleteJournalEntry.bind(null, e.id)}>
                  <Button type="submit" variant="ghost">
                    Delete
                  </Button>
                </form>
              </div>
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {e.postings.map((p) => {
                  const amt = Number(p.amount);
                  return (
                    <li key={p.id} className="flex items-center justify-between py-1.5">
                      <span className="text-slate-600">{p.account.code}</span>
                      <span className={`tabular-nums ${amt < 0 ? "text-slate-500" : "text-slate-800"}`}>
                        {amt < 0 ? `(${Math.abs(amt).toFixed(2)})` : amt.toFixed(2)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
