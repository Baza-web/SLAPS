import { fmtDate } from "@/lib/dates";
import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, EmptyState, inputClass } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import type { MembershipStatus } from "@prisma/client";

const STATUS_TONE = { ACTIVE: "green", LAPSED: "red", PENDING: "amber" } as const;
const STATUS_OPTIONS: MembershipStatus[] = ["ACTIVE", "LAPSED", "PENDING"];

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; tier?: string; status?: string }>;
}) {
  const { q, tier, status } = await searchParams;
  const session = await requireSession();

  const [members, tiers, totalCount] = await Promise.all([
    db.member.findMany({
      where: {
        organizationId: session.organizationId,
        ...(q && {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { jobTitle: { contains: q, mode: "insensitive" } },
          ],
        }),
        ...(tier && { tierId: tier }),
        ...(status && { status: status as MembershipStatus }),
      },
      include: { tier: true },
      orderBy: { name: "asc" },
    }),
    db.membershipTierDefinition.findMany({
      where: { organizationId: session.organizationId },
      orderBy: { rank: "asc" },
    }),
    db.member.count({ where: { organizationId: session.organizationId } }),
  ]);

  const filtered = Boolean(q || tier || status);

  return (
    <div>
      <PageHeader
        title="Members"
        description={
          filtered
            ? `${members.length} of ${totalCount} member${totalCount === 1 ? "" : "s"} match`
            : `${members.length} member${members.length === 1 ? "" : "s"} in the directory`
        }
        action={
          <div className="flex flex-wrap gap-2">
            <a href="/members/export" className="print:hidden">
              <Button variant="secondary">Export CSV</Button>
            </a>
            <Link href="/members/import" className="print:hidden">
              <Button variant="secondary">Import CSV</Button>
            </Link>
            <Link href="/members/new" className="print:hidden">
              <Button>+ Add member</Button>
            </Link>
            <PrintButton />
          </div>
        }
      />

      <p className="mb-4 hidden text-sm font-medium text-slate-700 print:block">
        {session.organizationName}
      </p>

      {totalCount > 0 && (
        <form className="mb-4 flex flex-wrap items-end gap-3 print:hidden">
          <label className="block text-sm font-medium text-slate-700">
            Search
            <input
              type="text"
              name="q"
              defaultValue={q ?? ""}
              placeholder="Name, email, or job title"
              className={`${inputClass} w-64`}
            />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Tier
            <select name="tier" defaultValue={tier ?? ""} className={inputClass}>
              <option value="">All tiers</option>
              {tiers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Status
            <select name="status" defaultValue={status ?? ""} className={inputClass}>
              <option value="">All statuses</option>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="secondary">
            Filter
          </Button>
          {filtered && (
            <Link href="/members" className="text-sm text-slate-500 hover:text-slate-800">
              Clear
            </Link>
          )}
        </form>
      )}

      {members.length === 0 ? (
        <EmptyState
          title={filtered ? "No members match" : "No members yet"}
          description={filtered ? "Try a different search or filter." : "Add the first member to start the directory."}
        />
      ) : (
        <Card className="overflow-hidden print:border-0 print:shadow-none">
          <table className="fits w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="hidden px-4 py-3 md:table-cell">Job title</th>
                <th className="hidden px-4 py-3 md:table-cell">Tier</th>
                <th className="px-4 py-3">Status</th>
                <th className="hidden px-4 py-3 md:table-cell">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Link href={`/members/${m.id}`} className="font-medium text-brand-700">
                      {m.name}
                    </Link>
                    {m.email && <p className="break-all text-xs text-slate-500">{m.email}</p>}
                    <p className="text-xs text-slate-500 md:hidden">{[m.jobTitle, m.tier.name].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{m.jobTitle ?? "—"}</td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <Badge tone="brand">{m.tier.name}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS_TONE[m.status]}>{m.status}</Badge>
                  </td>
                  <td className="hidden px-4 py-3 text-slate-500 md:table-cell">
                    {fmtDate(m.joinedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
