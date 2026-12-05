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

async function seedAdmin() {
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
    },
  });

  console.log(`Created admin user: ${email}`);
  if (!process.env.SEED_ADMIN_PASSWORD) {
    console.log(`Default password: ${password} — change this after first login.`);
  }
}

async function seedChartOfAccounts() {
  const existing = await db.account.count();
  if (existing > 0) {
    console.log("Chart of accounts already present, skipping.");
    return;
  }

  await db.account.createMany({ data: CHART_OF_ACCOUNTS });
  console.log(`Created ${CHART_OF_ACCOUNTS.length} starter accounts.`);
}

async function main() {
  await seedAdmin();
  await seedChartOfAccounts();
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
