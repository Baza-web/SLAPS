-- CreateEnum
CREATE TYPE "QrTargetKind" AS ENUM ('MEMBER', 'EVENT', 'GROUP', 'MEETING');

-- CreateTable
CREATE TABLE "QrScan" (
    "id" TEXT NOT NULL,
    "kind" "QrTargetKind" NOT NULL,
    "targetId" TEXT NOT NULL,
    "targetLabel" TEXT NOT NULL,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scannedByUserId" TEXT,
    "organizationId" TEXT NOT NULL,

    CONSTRAINT "QrScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QrScan_organizationId_scannedAt_idx" ON "QrScan"("organizationId", "scannedAt");

-- AddForeignKey
ALTER TABLE "QrScan" ADD CONSTRAINT "QrScan_scannedByUserId_fkey" FOREIGN KEY ("scannedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QrScan" ADD CONSTRAINT "QrScan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

