import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { createGroup } from "./actions";

export default async function GroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const groups = await db.group.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { name: "asc" },
    include: { _count: { select: { members: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Groups" description="Organize members into working groups or sub-committees." />

      {error === "duplicate_name" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          A group with that name already exists.
        </p>
      )}

      <Card className="p-5">
        <form action={createGroup} className="flex flex-wrap items-end gap-3">
          <Field label="Group name">
            <input name="name" required className={inputClass} />
          </Field>
          <Field label="Description">
            <input name="description" className={inputClass} />
          </Field>
          <Button type="submit">+ Create group</Button>
        </form>
      </Card>

      {groups.length === 0 ? (
        <EmptyState title="No groups yet" description="Create one above to start organizing members." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g) => (
            <Link key={g.id} href={`/groups/${g.id}`}>
              <Card className="p-5 transition-shadow hover:shadow-md">
                <p className="font-medium text-slate-900">{g.name}</p>
                {g.description && <p className="mt-1 text-sm text-slate-500">{g.description}</p>}
                <p className="mt-3 text-xs text-slate-400">{g._count.members} member(s)</p>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
