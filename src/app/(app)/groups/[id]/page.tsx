import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import { QrCard } from "@/components/qr-card";
import { addMemberToGroup, removeMemberFromGroup, deleteGroup } from "../actions";

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireSession();

  const [group, allMembers] = await Promise.all([
    db.group.findFirst({
      where: { id, organizationId: session.organizationId },
      include: { members: { orderBy: { name: "asc" } } },
    }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
  ]);

  if (!group) notFound();

  const memberIds = new Set(group.members.map((m) => m.id));
  const available = allMembers.filter((m) => !memberIds.has(m.id));

  return (
    <div className="space-y-6">
      <PageHeader
        title={group.name}
        description={group.description ?? undefined}
        action={
          <div className="flex items-center gap-2">
            <form action={deleteGroup.bind(null, group.id)} className="print:hidden">
              <Button type="submit" variant="ghost">
                Delete group
              </Button>
            </form>
            <PrintButton />
          </div>
        }
      />

      <p className="hidden text-sm font-medium text-slate-700 print:block">{session.organizationName}</p>

      <Card className="p-5">
        <QrCard kind="GROUP" id={group.id} label={group.name} />
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Members ({group.members.length})</h2>
        {group.members.length === 0 ? (
          <EmptyState title="No members in this group yet" />
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {group.members.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-slate-700">{m.name}</span>
                <form action={removeMemberFromGroup.bind(null, group.id, m.id)} className="print:hidden">
                  <Button type="submit" variant="ghost">
                    Remove
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}

        {available.length > 0 && (
          <form
            action={addMemberToGroup.bind(null, group.id)}
            className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4 print:hidden"
          >
            <Field label="Add member">
              <select name="memberId" required className={inputClass}>
                {available.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Button type="submit" variant="secondary">
              Add to group
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
