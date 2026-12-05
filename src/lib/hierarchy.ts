// Default staff hierarchy & membership tiers seeded for every newly created
// organization (via the seed script or /platform's createOrganization).
// These are just a starting point — each org's Admin can rename, reorder, add
// to, or delete these from the Hierarchy settings page; nothing here is fixed
// system behavior except the isPresident/isBoard flags, which the Presidency
// tab and Our Team page key off of instead of hardcoded role names.

export const DEFAULT_ROLES = [
  { name: "President", rank: 0, isPresident: true, isBoard: false },
  { name: "Vice President", rank: 1, isPresident: false, isBoard: false },
  { name: "Secretary", rank: 2, isPresident: false, isBoard: false },
  { name: "Treasurer", rank: 3, isPresident: false, isBoard: false },
  { name: "Committee Member", rank: 4, isPresident: false, isBoard: false },
  { name: "Board Advisor", rank: 5, isPresident: false, isBoard: true },
];

export const DEFAULT_TIERS = [
  { name: "Associate", rank: 0 },
  { name: "Affiliate", rank: 1 },
  { name: "Honorary", rank: 2 },
];

import type { Prisma, PrismaClient } from "@prisma/client";

type HierarchyClient = PrismaClient | Prisma.TransactionClient;

export async function seedHierarchyDefaults(client: HierarchyClient, organizationId: string) {
  await client.roleDefinition.createMany({
    data: DEFAULT_ROLES.map((r) => ({ ...r, organizationId })),
  });
  await client.membershipTierDefinition.createMany({
    data: DEFAULT_TIERS.map((t) => ({ ...t, organizationId })),
  });
}
