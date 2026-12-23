-- Adds dues-renewal automation per .claude/skills/erp-patterns/SKILL.md §1:
-- each tier gets an optional default annual price, and each member gets at
-- most one MembershipSubscription (its own schedule, separate from the
-- JournalEntry rows it produces).

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'LAPSED', 'CANCELLED');

-- AlterTable
ALTER TABLE "MembershipTierDefinition" ADD COLUMN "defaultAnnualAmount" DECIMAL(10,2);

-- CreateTable
CREATE TABLE "MembershipSubscription" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "annualAmount" DECIMAL(10,2) NOT NULL,
    "currentPeriodStart" TIMESTAMP(3) NOT NULL,
    "currentPeriodEnd" TIMESTAMP(3) NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "daysUntilDue" INTEGER NOT NULL DEFAULT 30,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MembershipSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MembershipSubscription_memberId_key" ON "MembershipSubscription"("memberId");
CREATE INDEX "MembershipSubscription_organizationId_idx" ON "MembershipSubscription"("organizationId");

-- AddForeignKey
ALTER TABLE "MembershipSubscription" ADD CONSTRAINT "MembershipSubscription_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MembershipSubscription" ADD CONSTRAINT "MembershipSubscription_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
