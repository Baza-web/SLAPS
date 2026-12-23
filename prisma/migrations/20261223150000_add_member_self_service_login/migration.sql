-- Member self-service login: its own small, separate credential table, not a
-- row in User/UserRole, so a member's own account can only ever reach the
-- read-mostly /me portal and never the staff app (see schema comment on
-- MemberLogin). Admin generates a one-time MemberInvite link and shares it
-- manually (there is no email-sending in this app); the member uses it to
-- set a password and activate MemberLogin.

-- CreateTable
CREATE TABLE "MemberLogin" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MemberLogin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberInvite" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MemberInvite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MemberLogin_memberId_key" ON "MemberLogin"("memberId");
CREATE UNIQUE INDEX "MemberLogin_email_key" ON "MemberLogin"("email");
CREATE INDEX "MemberLogin_organizationId_idx" ON "MemberLogin"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "MemberInvite_token_key" ON "MemberInvite"("token");
CREATE INDEX "MemberInvite_organizationId_idx" ON "MemberInvite"("organizationId");
CREATE INDEX "MemberInvite_memberId_idx" ON "MemberInvite"("memberId");

-- AddForeignKey
ALTER TABLE "MemberLogin" ADD CONSTRAINT "MemberLogin_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemberLogin" ADD CONSTRAINT "MemberLogin_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberInvite" ADD CONSTRAINT "MemberInvite_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MemberInvite" ADD CONSTRAINT "MemberInvite_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
