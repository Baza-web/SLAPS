import { db } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { createOrganization } from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "All fields are required.",
  weak_password: "The first admin's password needs to be at least 8 characters.",
  duplicate: "That organization slug or admin email is already in use.",
};

export default async function PlatformPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  await requireSuperAdmin();

  const organizations = await db.organization.findMany({
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { users: true, members: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform"
        description="Every national association on this system — each fully isolated from the others. Super Admin only."
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not create that organization."}
        </p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Onboard a new association</h2>
        <p className="mt-1 text-xs text-slate-500">
          Creates a new, fully isolated organization and its first Admin login — the same ASA
          sister-association setup the seed script does, from the UI instead of the command line.
        </p>
        <form action={createOrganization} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Association name">
            <input name="orgName" placeholder="e.g. SLAPS Malaysia" required className={inputClass} />
          </Field>
          <Field label="Slug">
            <input name="orgSlug" placeholder="e.g. slaps-malaysia" required className={inputClass} />
          </Field>
          <Field label="Country">
            <input name="country" placeholder="e.g. Malaysia" className={inputClass} />
          </Field>
          <Field label="First admin — name">
            <input name="adminName" required className={inputClass} />
          </Field>
          <Field label="First admin — email">
            <input name="adminEmail" type="email" required className={inputClass} />
          </Field>
          <Field label="First admin — password">
            <input name="adminPassword" type="password" minLength={8} required className={inputClass} />
          </Field>
          <div className="flex items-end">
            <Button type="submit">+ Create organization</Button>
          </div>
        </form>
      </Card>

      {organizations.length === 0 ? (
        <EmptyState title="No organizations yet" />
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Organizations</h2>
          </div>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-2">Name</th>
                <th className="px-5 py-2">Country</th>
                <th className="px-5 py-2">Slug</th>
                <th className="px-5 py-2">Users</th>
                <th className="px-5 py-2">Members</th>
                <th className="px-5 py-2">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {organizations.map((org) => (
                <tr key={org.id}>
                  <td className="px-5 py-2 font-medium text-slate-900">{org.name}</td>
                  <td className="px-5 py-2 text-slate-600">{org.country ?? "—"}</td>
                  <td className="px-5 py-2">
                    <Badge tone="slate">{org.slug}</Badge>
                  </td>
                  <td className="px-5 py-2 text-slate-600">{org._count.users}</td>
                  <td className="px-5 py-2 text-slate-600">{org._count.members}</td>
                  <td className="px-5 py-2 text-slate-500">{org.createdAt.toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
