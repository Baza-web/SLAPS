-- CreateEnum
CREATE TYPE "QrVia" AS ENUM ('SCAN', 'LINK');

-- AlterTable
ALTER TABLE "QrScan" ADD COLUMN     "via" "QrVia" NOT NULL DEFAULT 'SCAN';

