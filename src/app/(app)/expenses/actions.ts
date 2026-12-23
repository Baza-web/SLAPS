"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { req, num, date } from "@/lib/form";
import type { SessionPayload } from "@/lib/auth";

// Who may approve/reject/pay a claim — a broader set than requireAdmin()'s
// ADMIN/SUPER_ADMIN, since in practice a Treasurer runs this day to day (same
// reasoning CLAUDE.md gives for Accounts and Dues both using requireSession()).
function canReview(session: SessionPayload) {
  return session.role === "ADMIN" || session.role === "SUPER_ADMIN" || session.role === "TREASURER";
}

function toCents(n: number) {
  return Math.round(n * 100);
}

export async function submitExpenseClaim(formData: FormData) {
  const session = await requireSession();
  const accountId = req(formData.get("accountId"));
  const amount = num(formData.get("amount"));
  const description = req(formData.get("description"));
  const expenseDate = date(formData.get("expenseDate"));
  if (!accountId || amount === null || amount <= 0 || !description || !expenseDate) {
    redirect("/expenses?error=missing");
  }

  const account = await db.account.findFirst({
    where: { id: accountId, organizationId: session.organizationId, type: "EXPENSE" },
  });
  if (!account) notFound();

  await db.expenseClaim.create({
    data: {
      organizationId: session.organizationId,
      submittedById: session.userId,
      accountId,
      amount,
      description,
      expenseDate,
    },
  });

  revalidatePath("/expenses");
  redirect("/expenses");
}

export async function withdrawClaim(id: string) {
  const session = await requireSession();
  const claim = await db.expenseClaim.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!claim) notFound();
  if (claim.submittedById !== session.userId || claim.status !== "PENDING") notFound();

  await db.expenseClaim.delete({ where: { id } });
  revalidatePath("/expenses");
  redirect("/expenses");
}

export async function approveClaim(id: string) {
  const session = await requireSession();
  if (!canReview(session)) notFound();

  const claim = await db.expenseClaim.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!claim || claim.status !== "PENDING") notFound();
  // Segregation of duties: whoever submitted a claim can't be the one who
  // approves it, even if they also hold a reviewing role.
  if (claim.submittedById === session.userId) redirect("/expenses?error=self_review");

  await db.expenseClaim.update({
    where: { id },
    data: { status: "APPROVED", reviewedById: session.userId, reviewNote: null },
  });

  revalidatePath("/expenses");
  redirect("/expenses");
}

export async function rejectClaim(id: string, formData: FormData) {
  const session = await requireSession();
  if (!canReview(session)) notFound();

  const claim = await db.expenseClaim.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!claim || claim.status !== "PENDING") notFound();
  if (claim.submittedById === session.userId) redirect("/expenses?error=self_review");

  const reviewNote = req(formData.get("reviewNote")) || null;

  await db.expenseClaim.update({
    where: { id },
    data: { status: "REJECTED", reviewedById: session.userId, reviewNote },
  });

  revalidatePath("/expenses");
  redirect("/expenses");
}

export async function markClaimPaid(id: string, formData: FormData) {
  const session = await requireSession();
  if (!canReview(session)) notFound();

  const claim = await db.expenseClaim.findFirst({ where: { id, organizationId: session.organizationId } });
  if (!claim || claim.status !== "APPROVED") notFound();

  const paidFromAccountId = req(formData.get("paidFromAccountId"));
  const paidFromAccount = await db.account.findFirst({
    where: { id: paidFromAccountId, organizationId: session.organizationId, type: "ASSET" },
  });
  if (!paidFromAccount) redirect("/expenses?error=missing");

  const cents = toCents(Number(claim.amount));

  await db.$transaction(async (tx) => {
    const entry = await tx.journalEntry.create({
      data: {
        date: new Date(),
        description: claim.description,
        voucherType: "EXPENSE",
        organizationId: session.organizationId,
      },
    });

    await tx.posting.createMany({
      data: [
        { entryId: entry.id, accountId: claim.accountId, amount: cents / 100, organizationId: session.organizationId },
        {
          entryId: entry.id,
          accountId: paidFromAccount.id,
          amount: -cents / 100,
          organizationId: session.organizationId,
        },
      ],
    });

    await tx.expenseClaim.update({
      where: { id },
      data: { status: "PAID", journalEntryId: entry.id },
    });
  });

  revalidatePath("/expenses");
  redirect("/expenses");
}
