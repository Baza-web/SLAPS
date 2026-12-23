import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { addPresident } from "./actions";
import { PrintButton } from "@/components/print-button";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Member, AGM number, and start date are all required.",
  duplicate_agm: "A term for that AGM number already exists.",
};

function fmtRange(start: Date, end: Date | null) {
  const s = start.toLocaleDateString("en-LK", { year: "numeric", month: "short" });
  if (!end) return `${s} – Present`;
  const e = end.toLocaleDateString("en-LK", { year: "numeric", month: "short" });
  return `${s} – ${e}`;
}

function Avatar({ name, photoUrl }: { name: string; photoUrl?: string | null }) {
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photoUrl} alt={name} className="h-14 w-14 rounded-full object-cover" />;
  }
  const initials = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  return (
    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-lg font-semibold text-brand-700">
      {initials}
    </div>
  );
}

export default async function PresidencyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const canManage = session.role === "ADMIN" || session.role === "SUPER_ADMIN";

  const [presidencies, members] = await Promise.all([
    db.committeeRole.findMany({
      where: { organizationId: session.organizationId, roleDefinition: { isPresident: true } },
      include: { term: true, member: true },
      orderBy: { term: { startDate: "desc" } },
    }),
    db.member.findMany({ where: { organizationId: session.organizationId }, orderBy: { name: "asc" } }),
  ]);

  let pastAssigned = false;
  const rows = presidencies.map((p) => {
    let label: "Current" | "Immediate Past President" | "Past President";
    if (!p.term.endDate) {
      label = "Current";
    } else if (!pastAssigned) {
      label = "Immediate Past President";
      pastAssigned = true;
    } else {
      label = "Past President";
    }
    return { ...p, label };
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Presidency"
        description="Every President SLAAPS has had, by AGM term — click a name for their profile."
        action={<PrintButton />}
      />

      <p className="hidden text-sm font-medium text-slate-700 print:block">{session.organizationName}</p>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 print:hidden">
          {ERROR_MESSAGE[error] ?? "Could not save this."}
        </p>
      )}

      {canManage && (
        <Card className="p-5 print:hidden">
          <h2 className="text-sm font-semibold text-slate-900">Record a new president</h2>
          <p className="mt-1 text-xs text-slate-500">
            Starting a new term automatically closes whoever currently holds the role — they become
            the Immediate Past President.
          </p>
          <form action={addPresident} className="mt-3 flex flex-wrap items-end gap-3">
            <Field label="Member">
              <select name="memberId" required className={inputClass}>
                <option value="">Select a member…</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="AGM number">
              <input name="agmNumber" type="number" required className={inputClass} style={{ width: 110 }} />
            </Field>
            <Field label="Start date">
              <input name="startDate" type="date" required className={inputClass} />
            </Field>
            <Field label="Notes (optional)">
              <input name="notes" className={inputClass} />
            </Field>
            <Button type="submit">+ Record president</Button>
          </form>
        </Card>
      )}

      {rows.length === 0 ? (
        <EmptyState
          title="No presidency history recorded yet"
          description={
            canManage
              ? "Use the form above to record SLAAPS's current president and build out the history over time."
              : "An Admin or Super Admin can record presidency history here."
          }
        />
      ) : (
        <div className="space-y-3">
          {rows.map((p) => (
            <Card key={p.id} className="flex items-center gap-4 p-5">
              <Avatar name={p.member.name} photoUrl={p.member.photoUrl} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link href={`/members/${p.member.id}`} className="font-semibold text-slate-900 hover:text-brand-700">
                    {p.member.name}
                  </Link>
                  <Badge tone={p.label === "Current" ? "green" : p.label === "Immediate Past President" ? "brand" : "slate"}>
                    {p.label === "Current" ? "President (Current)" : p.label}
                  </Badge>
                </div>
                <p className="mt-0.5 text-sm text-slate-500">
                  AGM {p.term.agmNumber} · {fmtRange(p.term.startDate, p.term.endDate)}
                </p>
                {p.term.notes && <p className="mt-1 text-sm text-slate-600">{p.term.notes}</p>}
              </div>
              {canManage && (
                <Link href={`/presidency/${p.term.id}`} className="print:hidden">
                  <Button variant="secondary">Edit</Button>
                </Link>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
