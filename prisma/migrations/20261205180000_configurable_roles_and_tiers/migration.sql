-- Replace the fixed CommitteeRoleType / MembershipTier enums with per-org,
-- admin-editable lists. Hand-written (not purely auto-generated) because it
-- backfills existing data from the old enum columns before dropping them.

-- CreateTable
CREATE TABLE "RoleDefinition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL DEFAULT 0,
    "isPresident" BOOLEAN NOT NULL DEFAULT false,
    "isBoard" BOOLEAN NOT NULL DEFAULT false,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoleDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipTierDefinition" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rank" INTEGER NOT NULL DEFAULT 0,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MembershipTierDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RoleDefinition_organizationId_idx" ON "RoleDefinition"("organizationId");
CREATE UNIQUE INDEX "RoleDefinition_organizationId_name_key" ON "RoleDefinition"("organizationId", "name");
CREATE INDEX "MembershipTierDefinition_organizationId_idx" ON "MembershipTierDefinition"("organizationId");
CREATE UNIQUE INDEX "MembershipTierDefinition_organizationId_name_key" ON "MembershipTierDefinition"("organizationId", "name");

-- AddForeignKey
ALTER TABLE "RoleDefinition" ADD CONSTRAINT "RoleDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MembershipTierDefinition" ADD CONSTRAINT "MembershipTierDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed every existing organization with the current defaults, so existing
-- data has somewhere to point before the old enum columns are dropped.
INSERT INTO "RoleDefinition" ("id", "name", "rank", "isPresident", "isBoard", "organizationId")
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || '1'), 1, 25), 'President', 0, true, false, o."id" FROM "Organization" o
UNION ALL
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || '2'), 1, 25), 'Vice President', 1, false, false, o."id" FROM "Organization" o
UNION ALL
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || '3'), 1, 25), 'Secretary', 2, false, false, o."id" FROM "Organization" o
UNION ALL
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || '4'), 1, 25), 'Treasurer', 3, false, false, o."id" FROM "Organization" o
UNION ALL
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || '5'), 1, 25), 'Committee Member', 4, false, false, o."id" FROM "Organization" o
UNION ALL
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || '6'), 1, 25), 'Board Advisor', 5, false, true, o."id" FROM "Organization" o;

INSERT INTO "MembershipTierDefinition" ("id", "name", "rank", "organizationId")
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || 'a'), 1, 25), 'Associate', 0, o."id" FROM "Organization" o
UNION ALL
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || 'b'), 1, 25), 'Affiliate', 1, o."id" FROM "Organization" o
UNION ALL
SELECT substr(md5(random()::text || clock_timestamp()::text || o."id" || 'c'), 1, 25), 'Honorary', 2, o."id" FROM "Organization" o;

-- Member.tier (enum) -> Member.tierId (FK), backfilled by name match within
-- the same organization, then the old column is dropped.
ALTER TABLE "Member" ADD COLUMN "tierId" TEXT;

UPDATE "Member" m
SET "tierId" = td."id"
FROM "MembershipTierDefinition" td
WHERE td."organizationId" = m."organizationId"
  AND td."name" = (CASE m."tier"
    WHEN 'ASSOCIATE' THEN 'Associate'
    WHEN 'AFFILIATE' THEN 'Affiliate'
    WHEN 'HONORARY' THEN 'Honorary'
  END);

ALTER TABLE "Member" ALTER COLUMN "tierId" SET NOT NULL;
ALTER TABLE "Member" DROP COLUMN "tier";
ALTER TABLE "Member" ADD CONSTRAINT "Member_tierId_fkey" FOREIGN KEY ("tierId") REFERENCES "MembershipTierDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CommitteeRole.roleType (enum) -> CommitteeRole.roleDefinitionId (FK), same
-- pattern.
ALTER TABLE "CommitteeRole" ADD COLUMN "roleDefinitionId" TEXT;

UPDATE "CommitteeRole" cr
SET "roleDefinitionId" = rd."id"
FROM "RoleDefinition" rd
WHERE rd."organizationId" = cr."organizationId"
  AND rd."name" = (CASE cr."roleType"
    WHEN 'PRESIDENT' THEN 'President'
    WHEN 'VICE_PRESIDENT' THEN 'Vice President'
    WHEN 'SECRETARY' THEN 'Secretary'
    WHEN 'TREASURER' THEN 'Treasurer'
    WHEN 'COMMITTEE_MEMBER' THEN 'Committee Member'
    WHEN 'BOARD_ADVISOR' THEN 'Board Advisor'
  END);

ALTER TABLE "CommitteeRole" ALTER COLUMN "roleDefinitionId" SET NOT NULL;
DROP INDEX IF EXISTS "CommitteeRole_termId_memberId_roleType_key";
ALTER TABLE "CommitteeRole" DROP COLUMN "roleType";
ALTER TABLE "CommitteeRole" ADD CONSTRAINT "CommitteeRole_roleDefinitionId_fkey" FOREIGN KEY ("roleDefinitionId") REFERENCES "RoleDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "CommitteeRole_termId_memberId_roleDefinitionId_key" ON "CommitteeRole"("termId", "memberId", "roleDefinitionId");

-- Drop the enums now that nothing references them.
DROP TYPE "MembershipTier";
DROP TYPE "CommitteeRoleType";
