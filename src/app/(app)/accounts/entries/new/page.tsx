import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Field, Button, inputClass } from "@/components/ui";
import { AccountsNav } from "@/components/accounts-nav";
import { PostingsEditor } from "@/components/postings-editor";
import { createJournalEntry } from "../../actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Date, description, and at least two posting lines are required.",
  invalid_amount: "Every posting line needs a non-zero amount.",
  unbalanced: "The posting lines must sum to exactly zero.",
};

export default async function NewJournalEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const [accounts, members, events] = await Promise.all([
    db.account.findMany({ where: { organizationId: session.organizationId }, orderBy: { code: "asc" } }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
    db.event.findMany({ where: { organizationId: session.organizationId }, orderBy: { eventDate: "desc" } }),
  ]);

  return (
    <div className="space-y-6">
      <AccountsNav />
      <PageHeader title="New journal entry" description="Record a balanced double-entry transaction." />

      {accounts.length < 2 ? (
        <Card className="p-5 text-sm text-slate-600">
          You need at least two accounts in the chart of accounts before recording an entry. Add
          them on the{" "}
          <a href="/accounts" className="text-brand-700">
            Accounts
          </a>{" "}
          page first.
        </Card>
      ) : (
        <Card className="p-6">
          {error && (
            <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
              {ERROR_MESSAGE[error] ?? "Could not save this entry."}
            </p>
          )}

          <form action={createJournalEntry} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Date">
                <input type="date" name="date" required className={inputClass} />
              </Field>
              <Field label="Type">
                <select name="voucherType" defaultValue="ADJUSTMENT" className={inputClass}>
                  <option value="DUES_INVOICE">Dues invoice</option>
                  <option value="DUES_PAYMENT">Dues payment</option>
                  <option value="EXPENSE">Expense</option>
                  <option value="ADJUSTMENT">Adjustment</option>
                  <option value="OPENING_BALANCE">Opening balance</option>
                </select>
              </Field>
              <Field label="Related member (optional)">
                <select name="memberId" defaultValue="" className={inputClass}>
                  <option value="">None</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Related event (optional)">
                <select name="eventId" defaultValue="" className={inputClass}>
                  <option value="">None</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Description">
              <input name="description" required className={inputClass} />
            </Field>

            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2 text-sm font-medium text-slate-700">Postings</p>
              <PostingsEditor accounts={accounts} />
            </div>

            <div className="flex justify-end">
              <Button type="submit">Save entry</Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
