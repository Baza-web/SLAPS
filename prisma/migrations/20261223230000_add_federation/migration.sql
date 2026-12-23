-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "foundedYear" INTEGER,
ADD COLUMN     "website" TEXT;

-- CreateTable
CREATE TABLE "FederationAnnouncement" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "postedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FederationAnnouncement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FederationCongress" (
    "id" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "hostCountry" TEXT NOT NULL,
    "hostOrgId" TEXT,
    "theme" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FederationCongress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FederationCongress_number_key" ON "FederationCongress"("number");

-- AddForeignKey
ALTER TABLE "FederationAnnouncement" ADD CONSTRAINT "FederationAnnouncement_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FederationCongress" ADD CONSTRAINT "FederationCongress_hostOrgId_fkey" FOREIGN KEY ("hostOrgId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

