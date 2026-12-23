"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, num, date } from "@/lib/form";
import { isUniqueConstraintError } from "@/lib/db-errors";

const RECEIVABLE_CODE = "Assets:Receivable:Members";
const DUES_INCOME_CODE = "Income:Dues";

function addYears(d: Date, years: number) {
  const next = new Date(d);
  next.setFullYear(next.getFullYear() + years);
  return next;
}

function toCents(n: number) {
  return Math.round(n * 100);
}

async function requireDuesAccounts(organizationId: string) {
  const [receivable, income] = await Promise.all([
    db.account.findFirst({ where: { organizationId, code: RECEIVABLE_CODE } }),
    db.account.findFirst({ where: { organizationId, code: DUES_INCOME_CODE } }),
  ]);
  // Seeded for every organization (see prisma/seed.ts) — if either is
  // missing, the chart of accounts itself was tampered with, not a user error.
  if (!receivable || !income) {
    throw new Error(`Dues accounts missing for organization ${organizationId}`);
  }
  return { receivable, income };
}

// Every account/relation filter below repeats organizationId directly, even
// where a relation already implies it — CLAUDE.md's multi-tenancy rule: a
// relation filter never inherits scoping from the parent on its own.
export async function outstandingBalance(organizationId: string, memberId: string): Promise<number> {
  const postings = await db.posting.findMany({
    where: {
      organizationId,
      account: { organizationId, code: RECEIVABLE_CODE },
      entry: { organizationId, memberId },
    },
    select: { amount: true },
  });
  return postings.reduce((sum, p) => sum + Number(p.amount), 0);
}

// Reused by the dashboard, which needs the same "overdue and still owing"
// definition as the Dues page itself — recomputed from postings each time,
// never a stored flag (see CLAUDE.md's Dues section).
export async function overdueDuesSummary(organizationId: string) {
  const [subscriptions, receivablePostings] = await Promise.all([
    db.membershipSubscription.findMany({
      where: { organizationId, status: "ACTIVE" },
      include: { member: true },
    }),
    db.posting.findMany({
      where: {
        organizationId,
        account: { organizationId, code: RECEIVABLE_CODE },
        entry: { organizationId, memberId: { not: null } },
      },
      select: { amount: true, entry: { select: { memberId: true } } },
    }),
  ]);

  const outstandingByMember = new Map<string, number>();
  for (const p of receivablePostings) {
    const memberId = p.entry.memberId!;
    outstandingByMember.set(memberId, (outstandingByMember.get(memberId) ?? 0) + Number(p.amount));
  }

  const now = Date.now();
  const overdue = subscriptions
    .map((sub) => {
      const dueDate = new Date(sub.currentPeriodEnd);
      dueDate.setDate(dueDate.getDate() + sub.daysUntilDue);
      return {
        memberId: sub.memberId,
        memberName: sub.member.name,
        outstanding: outstandingByMember.get(sub.memberId) ?? 0,
        isOverdue: dueDate.getTime() < now && (outstandingByMember.get(sub.memberId) ?? 0) > 0,
      };
    })
    .filter((s) => s.isOverdue)
    .sort((a, b) => b.outstanding - a.outstanding);

  return {
    count: overdue.length,
    totalOwed: overdue.reduce((sum, o) => sum + o.outstanding, 0),
    topOverdue: overdue.slice(0, 5),
  };
}

function revalidateDuesConsumers() {
  revalidatePath("/dues");
  revalidatePath("/members");
  revalidatePath("/accounts");
  revalidatePath("/accounts/entries");
  revalidatePath("/dashboard");
}

export async function enrollMember(formData: FormData) {
  const session = await requireSession();
  const memberId = req(formData.get("memberId"));
  const annualAmount = num(formData.get("annualAmount"));
  if (!memberId || !annualAmount || annualAmount <= 0) redirect("/dues?error=missing");

  const member = await db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } });
  if (!member) notFound();

  const { receivable, income } = await requireDuesAccounts(session.organizationId);
  const periodStart = new Date();
  const periodEnd = addYears(periodStart, 1);
  const cents = toCents(annualAmount);

  try {
    await db.$transaction(async (tx) => {
      await tx.membershipSubscription.create({
        data: {
          memberId,
          annualAmount,
          currentPeriodStart: periodStart,
          currentPeriodEnd: periodEnd,
          organizationId: session.organizationId,
        },
      });

      const entry = await tx.journalEntry.create({
        data: {
          date: periodStart,
          description: `Dues invoice — ${member.name} — ${periodStart.getFullYear()}`,
          voucherType: "DUES_INVOICE",
          memberId,
          organizationId: session.organizationId,
        },
      });

      await tx.posting.createMany({
        data: [
          { entryId: entry.id, accountId: receivable.id, amount: cents / 100, organizationId: session.organizationId },
          { entryId: entry.id, accountId: income.id, amount: -cents / 100, organizationId: session.organizationId },
        ],
      });
    });
  } catch (e) {
    if (isUniqueConstraintError(e)) redirect("/dues?error=already_enrolled");
    throw e;
  }

  revalidateDuesConsumers();
  redirect("/dues");
}

export async function renewSubscription(id: string, formData: FormData) {
  const session = await requireSession();
  const subscription = await db.membershipSubscription.findFirst({
    where: { id, organizationId: session.organizationId },
    include: { member: true },
  });
  if (!subscription) notFound();

  const amount = num(formData.get("annualAmount")) ?? Number(subscription.annualAmount);
  if (amount <= 0) redirect("/dues?error=invalid_amount");

  const { receivable, income } = await requireDuesAccounts(session.organizationId);
  const nextStart = subscription.currentPeriodEnd;
  const nextEnd = addYears(nextStart, 1);
  const cents = toCents(amount);

  await db.$transaction(async (tx) => {
    const entry = await tx.journalEntry.create({
      data: {
        date: nextStart,
        description: `Dues invoice — ${subscription.member.name} — ${nextStart.getFullYear()}`,
        voucherType: "DUES_INVOICE",
        memberId: subscription.memberId,
        organizationId: session.organizationId,
      },
    });

    await tx.posting.createMany({
      data: [
        { entryId: entry.id, accountId: receivable.id, amount: cents / 100, organizationId: session.organizationId },
        { entryId: entry.id, accountId: income.id, amount: -cents / 100, organizationId: session.organizationId },
      ],
    });

    await tx.membershipSubscription.update({
      where: { id },
      data: { annualAmount: amount, currentPeriodStart: nextStart, currentPeriodEnd: nextEnd, status: "ACTIVE" },
    });

    // Renewing is the explicit act of bringing a lapsed/cancelled member's
    // dues current again — reflect that on the member record too.
    if (subscription.member.status !== "ACTIVE") {
      await tx.member.update({ where: { id: subscription.memberId }, data: { status: "ACTIVE" } });
    }
  });

  revalidateDuesConsumers();
  redirect("/dues");
}

export async function recordDuesPayment(formData: FormData) {
  const session = await requireSession();
  const memberId = req(formData.get("memberId"));
  const depositAccountId = req(formData.get("depositAccountId"));
  const amount = num(formData.get("amount"));
  const paidOn = date(formData.get("date")) ?? new Date();
  if (!memberId || !depositAccountId || !amount || amount <= 0) redirect("/dues?error=missing");

  const [member, depositAccount] = await Promise.all([
    db.member.findFirst({ where: { id: memberId, organizationId: session.organizationId } }),
    db.account.findFirst({ where: { id: depositAccountId, organizationId: session.organizationId, type: "ASSET" } }),
  ]);
  if (!member || !depositAccount) notFound();
  if (depositAccount.code === RECEIVABLE_CODE) redirect("/dues?error=invalid_account");

  const { receivable } = await requireDuesAccounts(session.organizationId);
  const cents = toCents(amount);

  await db.$transaction(async (tx) => {
    const entry = await tx.journalEntry.create({
      data: {
        date: paidOn,
        description: `Dues payment — ${member.name}`,
        voucherType: "DUES_PAYMENT",
        memberId,
        organizationId: session.organizationId,
      },
    });

    await tx.posting.createMany({
      data: [
        { entryId: entry.id, accountId: depositAccount.id, amount: cents / 100, organizationId: session.organizationId },
        { entryId: entry.id, accountId: receivable.id, amount: -cents / 100, organizationId: session.organizationId },
      ],
    });
  });

  // If this payment clears everything owed and the member had lapsed over
  // it, bring both the subscription and the member record back to ACTIVE.
  const remaining = await outstandingBalance(session.organizationId, memberId);
  if (remaining <= 0) {
    const subscription = await db.membershipSubscription.findFirst({
      where: { memberId, organizationId: session.organizationId },
    });
    if (subscription && subscription.status === "LAPSED") {
      await db.$transaction([
        db.membershipSubscription.update({ where: { id: subscription.id }, data: { status: "ACTIVE" } }),
        db.member.update({ where: { id: memberId }, data: { status: "ACTIVE" } }),
      ]);
    }
  }

  revalidateDuesConsumers();
  redirect("/dues");
}

export async function markLapsed(id: string) {
  const session = await requireSession();
  const subscription = await db.membershipSubscription.findFirst({
    where: { id, organizationId: session.organizationId },
  });
  if (!subscription) notFound();
  if (subscription.status !== "ACTIVE") {
    revalidateDuesConsumers();
    redirect("/dues");
  }

  // Recomputed server-side, never trusted from a client-only "overdue" flag.
  const dueDate = new Date(subscription.currentPeriodEnd);
  dueDate.setDate(dueDate.getDate() + subscription.daysUntilDue);
  const isOverdue = dueDate.getTime() < Date.now();
  const owed = await outstandingBalance(session.organizationId, subscription.memberId);

  if (isOverdue && owed > 0) {
    await db.$transaction([
      db.membershipSubscription.update({ where: { id }, data: { status: "LAPSED" } }),
      db.member.update({ where: { id: subscription.memberId }, data: { status: "LAPSED" } }),
    ]);
  }

  revalidateDuesConsumers();
  redirect("/dues");
}

export async function cancelSubscription(id: string) {
  const session = await requireSession();
  await db.membershipSubscription.updateMany({
    where: { id, organizationId: session.organizationId },
    data: { status: "CANCELLED" },
  });
  revalidateDuesConsumers();
  redirect("/dues");
}
