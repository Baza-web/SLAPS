import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, EmptyState } from "@/components/ui";
import { PrintButton } from "@/components/print-button";

function Avatar({ name, photoUrl, size = 48 }: { name: string; photoUrl?: string | null; size?: number }) {
  if (photoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return (
      <img
        src={photoUrl}
        alt={name}
        width={size}
        height={size}
        className="rounded-full object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div
      className="flex items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700"
      style={{ width: size, height: size, fontSize: size / 2.5 }}
    >
      {initials}
    </div>
  );
}

export default async function TeamPage() {
  const session = await requireSession();
  const canManage = session.role === "ADMIN" || session.role === "SUPER_ADMIN";
  const current =
    (await db.committeeTerm.findFirst({
      where: { endDate: null, organizationId: session.organizationId },
      orderBy: { agmNumber: "desc" },
      include: {
        roles: {
          include: { member: true, roleDefinition: true },
          orderBy: { roleDefinition: { rank: "asc" } },
        },
      },
    })) ??
    (await db.committeeTerm.findFirst({
      where: { organizationId: session.organizationId },
      orderBy: { agmNumber: "desc" },
      include: {
        roles: {
          include: { member: true, roleDefinition: true },
          orderBy: { roleDefinition: { rank: "asc" } },
        },
      },
    }));

  return (
    <div>
      <PageHeader
        title="Our Team"
        description={current ? `AGM ${current.agmNumber} Executive Committee & Board of Advisors` : undefined}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href="/team/history" className="print:hidden">
              <Button variant="secondary">History</Button>
            </Link>
            {canManage && (
              <Link href="/team/manage" className="print:hidden">
                <Button variant="secondary">Manage roles</Button>
              </Link>
            )}
            <PrintButton />
          </div>
        }
      />

      {current && (
        <p className="mb-4 hidden text-sm font-medium text-slate-700 print:block">
          {session.organizationName}
        </p>
      )}

      {!current ? (
        <EmptyState
          title="No committee term yet"
          description="Create an AGM term and assign roles to see the team here."
        />
      ) : (
        <div className="space-y-8">
          {current.roles.some((r) => r.roleDefinition.isPresident) && (
            <div>
              {current.roles
                .filter((r) => r.roleDefinition.isPresident)
                .map((r) => (
                  <Card key={r.id} className="flex items-center gap-5 bg-gradient-to-br from-brand-50 to-white p-6">
                    <Avatar name={r.member.name} photoUrl={r.member.photoUrl} size={72} />
                    <div>
                      <Badge tone="brand">{r.roleDefinition.name}</Badge>
                      <p className="mt-1 text-lg font-semibold text-slate-900">{r.member.name}</p>
                      {r.member.jobTitle && (
                        <p className="text-sm text-slate-500">{r.member.jobTitle}</p>
                      )}
                      {r.member.bio && <p className="mt-1 text-sm text-slate-600">{r.member.bio}</p>}
                    </div>
                  </Card>
                ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {current.roles
              .filter((r) => !r.roleDefinition.isPresident && !r.roleDefinition.isBoard)
              .map((r) => (
                <Card key={r.id} className="flex items-center gap-4 p-5">
                  <Avatar name={r.member.name} photoUrl={r.member.photoUrl} />
                  <div className="min-w-0">
                    <Badge>{r.roleDefinition.name}</Badge>
                    <p className="mt-1 truncate font-medium text-slate-900">{r.member.name}</p>
                    {r.member.jobTitle && (
                      <p className="truncate text-xs text-slate-500">{r.member.jobTitle}</p>
                    )}
                  </div>
                </Card>
              ))}
          </div>

          {current.roles.some((r) => r.roleDefinition.isBoard) && (
            <div>
              <h2 className="mb-3 text-sm font-semibold text-slate-900">Board of Advisors</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {current.roles
                  .filter((r) => r.roleDefinition.isBoard)
                  .map((r) => (
                    <Card key={r.id} className="flex items-center gap-4 p-5">
                      <Avatar name={r.member.name} photoUrl={r.member.photoUrl} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{r.member.name}</p>
                        {r.member.jobTitle && (
                          <p className="truncate text-xs text-slate-500">{r.member.jobTitle}</p>
                        )}
                      </div>
                    </Card>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
