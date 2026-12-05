import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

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

  const existing = await db.organization.findUnique({ where: { slug } });
  if (existing) {
    console.log(`Organization already exists: ${name} (${slug})`);
    return existing;
  }

  const org = await db.organization.create({ data: { slug, name } });
  console.log(`Created organization: ${name} (${slug})`);
  return org;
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
  await seedAdmin(org.id);
  await seedChartOfAccounts(org.id);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
