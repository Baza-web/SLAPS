import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, inputClass, EmptyState } from "@/components/ui";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const session = await requireSession();
  const orgId = session.organizationId;
  const query = q?.trim() ?? "";

  const [members, groups, projects, tasks, events] = query
    ? await Promise.all([
        db.member.findMany({
          where: {
            organizationId: orgId,
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
              { jobTitle: { contains: query, mode: "insensitive" } },
            ],
          },
          take: 20,
          orderBy: { name: "asc" },
        }),
        db.group.findMany({
          where: { organizationId: orgId, name: { contains: query, mode: "insensitive" } },
          take: 20,
          orderBy: { name: "asc" },
        }),
        db.project.findMany({
          where: { organizationId: orgId, name: { contains: query, mode: "insensitive" } },
          take: 20,
          orderBy: { name: "asc" },
        }),
        db.task.findMany({
          where: { organizationId: orgId, title: { contains: query, mode: "insensitive" } },
          take: 20,
          orderBy: { createdAt: "desc" },
        }),
        db.event.findMany({
          where: { organizationId: orgId, name: { contains: query, mode: "insensitive" } },
          take: 20,
          orderBy: { eventDate: "desc" },
        }),
      ])
    : [[], [], [], [], []];

  const totalResults = members.length + groups.length + projects.length + tasks.length + events.length;

  const sections = [
    { label: "Members", items: members.map((m) => ({ id: m.id, title: m.name, subtitle: m.email ?? m.jobTitle ?? undefined, href: `/members/${m.id}` })) },
    { label: "Groups", items: groups.map((g) => ({ id: g.id, title: g.name, subtitle: g.description ?? undefined, href: `/groups/${g.id}` })) },
    { label: "Projects", items: projects.map((p) => ({ id: p.id, title: p.name, subtitle: p.status, href: `/projects/${p.id}` })) },
    { label: "Tasks", items: tasks.map((t) => ({ id: t.id, title: t.title, subtitle: t.status, href: `/tasks` })) },
    { label: "Events", items: events.map((e) => ({ id: e.id, title: e.name, subtitle: e.eventDate.toLocaleDateString(), href: `/events/${e.id}` })) },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Search"
        description={
          query
            ? `${totalResults} result${totalResults === 1 ? "" : "s"} for "${query}"`
            : "Search across members, groups, projects, tasks, and events."
        }
      />

      <form className="flex items-end gap-2">
        <input
          type="text"
          name="q"
          defaultValue={query}
          placeholder="Search everything…"
          autoFocus
          className={`${inputClass} max-w-md`}
        />
        <Button type="submit">Search</Button>
      </form>

      {!query ? null : totalResults === 0 ? (
        <EmptyState title="No results" description={`Nothing matches "${query}".`} />
      ) : (
        <div className="space-y-4">
          {sections
            .filter((s) => s.items.length > 0)
            .map((s) => (
              <Card key={s.label} className="overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">{s.label}</h2>
                  <Badge>{s.items.length}</Badge>
                </div>
                <ul className="divide-y divide-slate-100">
                  {s.items.map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className="flex items-center justify-between px-5 py-3 text-sm hover:bg-slate-50"
                      >
                        <span className="font-medium text-brand-700">{item.title}</span>
                        {item.subtitle && <span className="text-slate-500">{item.subtitle}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
}
