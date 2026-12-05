import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass } from "@/components/ui";
import { createTerm, assignRole, removeRole, closeTerm } from "../actions";

export default async function ManageTeamPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const [terms, members, roleDefinitions] = await Promise.all([
    db.committeeTerm.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { agmNumber: "desc" },
      include: {
        roles: {
          include: { member: true, roleDefinition: true },
          orderBy: { roleDefinition: { rank: "asc" } },
        },
      },
    }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
    db.roleDefinition.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { rank: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Manage committee roles" description="Create AGM terms and assign Executive Committee / Board roles." />

      {error === "duplicate_agm" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          A term for that AGM number already exists.
        </p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">New AGM term</h2>
        <form action={createTerm} className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="AGM number">
            <input name="agmNumber" type="number" required className={inputClass} />
          </Field>
          <Field label="Start date">
            <input name="startDate" type="date" required className={inputClass} />
          </Field>
          <Field label="Notes">
            <input name="notes" className={inputClass} />
          </Field>
          <div className="sm:col-span-3">
            <Button type="submit">Create term</Button>
          </div>
        </form>
      </Card>

      {terms.map((term) => (
        <Card key={term.id} className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              AGM {term.agmNumber}{" "}
              {!term.endDate ? (
                <Badge tone="green">Current</Badge>
              ) : (
                <Badge>Closed</Badge>
              )}
            </h2>
            {!term.endDate && (
              <form action={closeTerm.bind(null, term.id)}>
                <Button type="submit" variant="ghost">
                  Close term
                </Button>
              </form>
            )}
          </div>

          <ul className="mt-3 space-y-2">
            {term.roles.map((r) => (
              <li key={r.id} className="flex items-center justify-between text-sm">
                <span>
                  <Badge>{r.roleDefinition.name}</Badge>{" "}
                  <span className="text-slate-700">{r.member.name}</span>
                </span>
                <form action={removeRole.bind(null, r.id)}>
                  <Button type="submit" variant="ghost">
                    Remove
                  </Button>
                </form>
              </li>
            ))}
          </ul>

          <form action={assignRole} className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
            <input type="hidden" name="termId" value={term.id} />
            <Field label="Member">
              <select name="memberId" required className={inputClass}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Role">
              <select name="roleDefinitionId" required className={inputClass}>
                {roleDefinitions.map((rd) => (
                  <option key={rd.id} value={rd.id}>
                    {rd.name}
                  </option>
                ))}
              </select>
            </Field>
            <Button type="submit" variant="secondary">
              Assign
            </Button>
          </form>
        </Card>
      ))}
    </div>
  );
}
