import { fmtDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { submitExpenseClaim, withdrawClaim, approveClaim, rejectClaim, markClaimPaid } from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Every field is required, and the amount must be greater than zero.",
  self_review: "You can't approve or reject your own expense claim — ask another Admin or Treasurer.",
};

const STATUS_TONE = { PENDING: "amber", APPROVED: "blue", PAID: "green", REJECTED: "red" } as const;

function fmt(n: number) {
  return n.toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const canReview = session.role === "ADMIN" || session.role === "SUPER_ADMIN" || session.role === "TREASURER";

  const [claims, expenseAccounts, assetAccounts] = await Promise.all([
    db.expenseClaim.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { createdAt: "desc" },
      include: { submittedBy: true, reviewedBy: true, account: true },
    }),
    db.account.findMany({ where: { organizationId: session.organizationId, type: "EXPENSE" }, orderBy: { code: "asc" } }),
    db.account.findMany({ where: { organizationId: session.organizationId, type: "ASSET" }, orderBy: { code: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expenses"
        description="Submit a reimbursable expense; an Admin or Treasurer approves it, then marks it paid."
        action={
          <a href="/expenses/export">
            <Button variant="secondary">Export CSV</Button>
          </a>
        }
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not save this."}
        </p>
      )}

      <Card className="p-5">
        <h2>Submit an expense claim</h2>
        {expenseAccounts.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            No Expense accounts exist yet — add one on the Chart of Accounts tab first.
          </p>
        ) : (
          <form action={submitExpenseClaim} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Expense account">
              <select name="accountId" required className={inputClass}>
                {expenseAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Amount (Rs.)">
              <input type="number" step="0.01" name="amount" required className={inputClass} />
            </Field>
            <Field label="Expense date">
              <input type="date" name="expenseDate" required className={inputClass} />
            </Field>
            <Field label="Description">
              <input name="description" placeholder="What was this for?" required className={inputClass} />
            </Field>
            <div className="sm:col-span-2 lg:col-span-4">
              <Button type="submit">+ Submit claim</Button>
            </div>
          </form>
        )}
      </Card>

      {claims.length === 0 ? (
        <EmptyState title="No expense claims yet" description="Submit one above." />
      ) : (
        <div className="space-y-3">
          {claims.map((c) => {
            const isMine = c.submittedById === session.userId;
            return (
              <Card key={c.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium text-slate-900">{c.description}</p>
                      <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-slate-500">
                      {c.account.name} · Rs. {fmt(Number(c.amount))} · {fmtDate(c.expenseDate)}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Submitted by {c.submittedBy.name}
                      {c.reviewedBy && <> · reviewed by {c.reviewedBy.name}</>}
                      {c.reviewNote && <> — &quot;{c.reviewNote}&quot;</>}
                    </p>
                  </div>

                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    {c.status === "PENDING" && isMine && (
                      <form action={withdrawClaim.bind(null, c.id)}>
                        <Button type="submit" variant="ghost">
                          Withdraw
                        </Button>
                      </form>
                    )}

                    {c.status === "PENDING" && canReview && !isMine && (
                      <div className="flex flex-col items-start gap-2 sm:items-end">
                        <form action={approveClaim.bind(null, c.id)}>
                          <Button type="submit" variant="secondary">
                            Approve
                          </Button>
                        </form>
                        <form action={rejectClaim.bind(null, c.id)} className="flex flex-wrap items-center gap-2">
                          <input
                            name="reviewNote"
                            placeholder="Reason (optional)"
                            className={`${inputClass} w-40`}
                          />
                          <Button type="submit" variant="ghost">
                            Reject
                          </Button>
                        </form>
                      </div>
                    )}

                    {c.status === "APPROVED" && canReview && assetAccounts.length > 0 && (
                      <form action={markClaimPaid.bind(null, c.id)} className="flex flex-wrap items-center gap-2">
                        <select name="paidFromAccountId" required className={`${inputClass} w-40`}>
                          {assetAccounts.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                        <Button type="submit" variant="secondary">
                          Mark paid
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
