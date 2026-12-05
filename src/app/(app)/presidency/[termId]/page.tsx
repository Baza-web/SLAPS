import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card, Button, Field, inputClass } from "@/components/ui";
import { updatePresident, deletePresident } from "../actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Member, AGM number, and start date are all required.",
  duplicate_agm: "A term for that AGM number already exists.",
};

export default async function EditPresidentPage({
  params,
  searchParams,
}: {
  params: Promise<{ termId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { termId } = await params;
  const { error } = await searchParams;
  const session = await requireAdmin();

  const term = await db.committeeTerm.findFirst({
    where: { id: termId, organizationId: session.organizationId },
    include: { roles: { where: { roleDefinition: { isPresident: true } }, include: { member: true } } },
  });
  if (!term) notFound();

  const president = term.roles[0]?.member;
  const members = await db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`AGM ${term.agmNumber} presidency`}
        description={president ? president.name : "No president recorded for this term"}
        action={
          <Link href="/presidency">
            <Button variant="secondary">← Presidency</Button>
          </Link>
        }
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not save this."}
        </p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Edit</h2>
        <form action={updatePresident.bind(null, term.id)} className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Member">
            <select name="memberId" defaultValue={president?.id ?? ""} required className={inputClass}>
              <option value="">Select a member…</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="AGM number">
            <input name="agmNumber" type="number" defaultValue={term.agmNumber} required className={inputClass} />
          </Field>
          <Field label="Start date">
            <input
              name="startDate"
              type="date"
              defaultValue={term.startDate.toISOString().slice(0, 10)}
              required
              className={inputClass}
            />
          </Field>
          <Field label="End date (leave blank if current)">
            <input
              name="endDate"
              type="date"
              defaultValue={term.endDate ? term.endDate.toISOString().slice(0, 10) : ""}
              className={inputClass}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes">
              <input name="notes" defaultValue={term.notes ?? ""} className={inputClass} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Remove this presidency record</h2>
        <p className="mt-1 text-xs text-slate-500">
          Removes the President role from this AGM term. The term itself (and any other roles on
          it) stays.
        </p>
        <form action={deletePresident.bind(null, term.id)} className="mt-3">
          <Button type="submit" variant="ghost">
            Delete
          </Button>
        </form>
      </Card>
    </div>
  );
}
