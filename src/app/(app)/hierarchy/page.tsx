import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass } from "@/components/ui";
import {
  createRole,
  updateRole,
  deleteRole,
  moveRole,
  createTier,
  updateTier,
  deleteTier,
  moveTier,
} from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "A name is required.",
  duplicate_role: "A role with that name already exists.",
  duplicate_tier: "A membership tier with that name already exists.",
  role_in_use: "That role is assigned to someone on a committee term — remove the assignment first.",
  tier_in_use: "That membership tier is in use by at least one member — move them to another tier first.",
};

export default async function HierarchyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireAdmin();

  const [roles, tiers] = await Promise.all([
    db.roleDefinition.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { rank: "asc" },
      include: { _count: { select: { committeeRoles: true } } },
    }),
    db.membershipTierDefinition.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { rank: "asc" },
      include: { _count: { select: { members: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hierarchy"
        description={`How ${session.organizationName} names its committee roles and membership tiers — rename, reorder, add, or remove any of these. Admin/Super Admin only.`}
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not save this."}
        </p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Committee roles</h2>
        <p className="mt-1 text-xs text-slate-500">
          Used on Our Team and the Presidency tab. Exactly one role should be marked
          &ldquo;President&rdquo; — marking a new one unmarks the old. &ldquo;Board&rdquo; roles show
          under their own Board of Advisors section on Our Team instead of the main committee grid.
        </p>

        <ul className="mt-4 space-y-2">
          {roles.map((role, i) => (
            <li key={role.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-100 p-3">
              <form action={moveRole.bind(null, role.id, "up")}>
                <Button type="submit" variant="ghost" disabled={i === 0}>
                  ↑
                </Button>
              </form>
              <form action={moveRole.bind(null, role.id, "down")}>
                <Button type="submit" variant="ghost" disabled={i === roles.length - 1}>
                  ↓
                </Button>
              </form>

              <form
                action={updateRole.bind(null, role.id)}
                className="flex flex-1 flex-wrap items-center gap-3"
              >
                <input name="name" defaultValue={role.name} required className={inputClass} style={{ width: 200 }} />
                <label className="flex items-center gap-1.5 text-sm text-slate-600">
                  <input type="checkbox" name="isPresident" defaultChecked={role.isPresident} />
                  President
                </label>
                <label className="flex items-center gap-1.5 text-sm text-slate-600">
                  <input type="checkbox" name="isBoard" defaultChecked={role.isBoard} />
                  Board
                </label>
                <Button type="submit" variant="secondary">
                  Save
                </Button>
              </form>

              {role._count.committeeRoles > 0 && <Badge>{role._count.committeeRoles} assigned</Badge>}

              <form action={deleteRole.bind(null, role.id)}>
                <Button type="submit" variant="ghost" disabled={role._count.committeeRoles > 0}>
                  Delete
                </Button>
              </form>
            </li>
          ))}
        </ul>

        <form action={createRole} className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          <Field label="New role name">
            <input name="name" required placeholder="e.g. New Member Liaison" className={inputClass} />
          </Field>
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" name="isPresident" />
            President
          </label>
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" name="isBoard" />
            Board
          </label>
          <Button type="submit">+ Add role</Button>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Membership tiers</h2>
        <p className="mt-1 text-xs text-slate-500">
          Used on the Members directory — e.g. Associate, Affiliate, Honorary, or your own like
          &ldquo;New Member&rdquo; or &ldquo;Lifetime Member&rdquo;. The dues/yr amount prefills the
          Dues page when enrolling a member at this tier — leave it blank for tiers that don&apos;t pay dues.
        </p>

        <ul className="mt-4 space-y-2">
          {tiers.map((tier, i) => (
            <li key={tier.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-100 p-3">
              <form action={moveTier.bind(null, tier.id, "up")}>
                <Button type="submit" variant="ghost" disabled={i === 0}>
                  ↑
                </Button>
              </form>
              <form action={moveTier.bind(null, tier.id, "down")}>
                <Button type="submit" variant="ghost" disabled={i === tiers.length - 1}>
                  ↓
                </Button>
              </form>

              <form action={updateTier.bind(null, tier.id)} className="flex flex-1 items-center gap-3">
                <input name="name" defaultValue={tier.name} required className={inputClass} style={{ width: 200 }} />
                <div className="flex items-center gap-1 text-sm text-slate-500">
                  <span>Rs.</span>
                  <input
                    name="defaultAnnualAmount"
                    type="number"
                    step="0.01"
                    min="0"
                    defaultValue={tier.defaultAnnualAmount ? Number(tier.defaultAnnualAmount) : ""}
                    placeholder="dues/yr"
                    className={inputClass}
                    style={{ width: 110 }}
                  />
                </div>
                <Button type="submit" variant="secondary">
                  Save
                </Button>
              </form>

              {tier._count.members > 0 && <Badge>{tier._count.members} members</Badge>}

              <form action={deleteTier.bind(null, tier.id)}>
                <Button type="submit" variant="ghost" disabled={tier._count.members > 0}>
                  Delete
                </Button>
              </form>
            </li>
          ))}
        </ul>

        <form action={createTier} className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          <Field label="New tier name">
            <input name="name" required placeholder="e.g. Lifetime Member" className={inputClass} />
          </Field>
          <Button type="submit">+ Add tier</Button>
        </form>
      </Card>
    </div>
  );
}
