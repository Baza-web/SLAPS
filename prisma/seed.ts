import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import type { UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedHierarchyDefaults } from "../src/lib/hierarchy";

const db = new PrismaClient();

// SLAAPS's real named founder accounts — not a generic demo admin. Each
// password comes from its own env var at deploy time; never hardcode a
// real person's password here. If the env var is unset (local/dev), a
// random one is generated and printed once so the account still works,
// but it's never the same value twice and never committed anywhere.
// Azra and Basith both own the platform — both are Super Admin / Platform
// Admin, able to onboard other ASA sister associations as new tenants.
const FOUNDERS: { email: string; name: string; role: UserRole; passwordEnv: string }[] = [
  { email: "azra@slaps.com", name: "Azra", role: "SUPER_ADMIN", passwordEnv: "AZRA_PASSWORD" },
  { email: "basith@slaps.com", name: "Basith", role: "SUPER_ADMIN", passwordEnv: "BASITH_PASSWORD" },
  { email: "nimmi@slaps.com", name: "Nimmi", role: "COMMITTEE", passwordEnv: "NIMMI_PASSWORD" },
];

const CHART_OF_ACCOUNTS = [
  { code: "Assets:Bank:Checking", name: "Bank — Checking", type: "ASSET" as const },
  { code: "Assets:Cash", name: "Cash in hand", type: "ASSET" as const },
  { code: "Assets:Receivable:Members", name: "Member dues receivable", type: "ASSET" as const },
  { code: "Equity:OpeningBalances", name: "Opening balances", type: "EQUITY" as const },
  { code: "Income:Dues", name: "Membership dues", type: "INCOME" as const },
  { code: "Income:EntranceFees", name: "Entrance fees", type: "INCOME" as const },
  { code: "Income:Donations", name: "Donations", type: "INCOME" as const },
  { code: "Expenses:Events:AGM", name: "AGM costs", type: "EXPENSE" as const },
  { code: "Expenses:CSR", name: "CSR project spend", type: "EXPENSE" as const },
  { code: "Expenses:Admin", name: "Admin & office costs", type: "EXPENSE" as const },
  { code: "Expenses:BankCharges", name: "Bank charges", type: "EXPENSE" as const },
];

// Every national secretaries' association onboarded onto this system (SLAAPS
// first, any ASA sister association later) is one Organization row, with its
// own admin and chart of accounts — never shared with another. To onboard a
// second one, run this seed again with ORG_NAME/ORG_SLUG/SEED_ADMIN_* set to
// its values; it will create a new, fully isolated Organization rather than
// reusing SLAAPS's.
async function seedOrganization() {
  const slug = process.env.ORG_SLUG ?? "slaaps";
  const name = process.env.ORG_NAME ?? "SLAAPS";
  const country = process.env.ORG_COUNTRY ?? (slug === "slaaps" ? "Sri Lanka" : undefined);

  const existing = await db.organization.findUnique({ where: { slug } });
  if (existing) {
    console.log(`Organization already exists: ${name} (${slug})`);
    return existing;
  }

  const foundedYear = process.env.ORG_FOUNDED_YEAR
    ? Number(process.env.ORG_FOUNDED_YEAR)
    : slug === "slaaps"
      ? 1990 // the year SLAAPS joined ASA — see CLAUDE.md's Multi-tenancy section
      : undefined;

  const org = await db.organization.create({ data: { slug, name, country, foundedYear } });
  await seedHierarchyDefaults(db, org.id);
  console.log(`Created organization: ${name} (${slug})`);
  return org;
}

// ASA's real Congress history — the one piece of institutional content this
// seed script writes that is deliberately NOT scoped to a single
// organization (see the FederationCongress model comment in schema.prisma).
// Idempotent on FederationCongress.number, so re-running the seed never
// duplicates it.
async function seedFederationHistory(slaapsOrgId: string | undefined) {
  const existing = await db.federationCongress.findUnique({ where: { number: 14 } });
  if (existing) return;

  await db.federationCongress.create({
    data: {
      number: 14,
      year: 2000,
      hostCountry: "Sri Lanka",
      hostOrgId: slaapsOrgId,
    },
  });
  console.log("Recorded ASA's 14th Congress (Sri Lanka, 2000).");
}

async function seedAdmin(organizationId: string) {
  const email = process.env.SEED_ADMIN_EMAIL ?? "admin@slaapsonline.com";
  const password = process.env.SEED_ADMIN_PASSWORD ?? "changeme123";

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin user already exists: ${email}`);
    return;
  }

  await db.user.create({
    data: {
      email,
      name: "SLAAPS Admin",
      passwordHash: await bcrypt.hash(password, 12),
      role: "ADMIN",
      organizationId,
    },
  });

  console.log(`Created admin user: ${email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.log(`Default password: ${password} — change this after first login.`);
  }
}

async function seedFounders(organizationId: string) {
  for (const founder of FOUNDERS) {
    const existing = await db.user.findUnique({ where: { email: founder.email } });
    if (existing) {
      console.log(`Founder user already exists: ${founder.email}`);
      continue;
    }

    const envPassword = process.env[founder.passwordEnv];
    const password = envPassword ?? randomBytes(9).toString("base64url");

    await db.user.create({
      data: {
        email: founder.email,
        name: founder.name,
        passwordHash: await bcrypt.hash(password, 12),
        role: founder.role,
        organizationId,
      },
    });

    console.log(`Created founder user: ${founder.email} (${founder.role})`);
    if (!envPassword) {
      console.log(
        `  ${founder.passwordEnv} not set — generated password: ${password} (share it securely and change it after first login).`,
      );
    }
  }

  // Azra is also a past SLAAPS president, so she gets a Member profile too.
  // Deliberately no CommitteeTerm/CommitteeRole here — her real AGM term
  // dates aren't known yet. Add that through the Presidency tab once they
  // are, rather than seeding a placeholder date range as if it were real
  // history (see CLAUDE.md).
  const azraMember = await db.member.findFirst({
    where: { organizationId, email: "azra@slaps.com" },
  });
  if (!azraMember) {
    const honoraryTier = await db.membershipTierDefinition.findFirst({
      where: { organizationId, name: "Honorary" },
    });
    if (!honoraryTier) {
      throw new Error("Honorary membership tier not found — run seedHierarchyDefaults first.");
    }
    await db.member.create({
      data: {
        name: "Azra",
        email: "azra@slaps.com",
        tierId: honoraryTier.id,
        status: "ACTIVE",
        organizationId,
      },
    });
    console.log(
      "Created Member profile for Azra (past president) — add her committee term via the Presidency tab once the real AGM dates are known.",
    );
  }
}

async function seedChartOfAccounts(organizationId: string) {
  const existing = await db.account.count({ where: { organizationId } });
  if (existing > 0) {
    console.log("Chart of accounts already present, skipping.");
    return;
  }

  await db.account.createMany({
    data: CHART_OF_ACCOUNTS.map((a) => ({ ...a, organizationId })),
  });
  console.log(`Created ${CHART_OF_ACCOUNTS.length} starter accounts.`);
}

async function main() {
  const org = await seedOrganization();
  // SLAAPS gets its three real named founders; any other association
  // onboarded via this script (a new ORG_SLUG) gets the generic fallback
  // admin instead — onboarding its own named users is for its own admin to
  // do from /platform or a follow-up seed run, not this script's job.
  if (org.slug === "slaaps") {
    await seedFounders(org.id);
    await seedFederationHistory(org.id);
  } else {
    await seedAdmin(org.id);
  }
  await seedChartOfAccounts(org.id);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
