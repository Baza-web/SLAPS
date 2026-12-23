import Link from "next/link";
import { db } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { PrintButton } from "@/components/print-button";
import {
  updateOrgProfile,
  postAnnouncement,
  deleteAnnouncement,
  createCongress,
  deleteCongress,
} from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "All required fields must be filled in.",
  duplicate_congress: "A Congress with that number is already recorded.",
  forbidden: "Only an Admin or Super Admin can update the association's federation profile.",
};

export default async function FederationPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireSession();
  const isAdmin = session.role === "ADMIN" || session.role === "SUPER_ADMIN";
  const isSuperAdmin = session.role === "SUPER_ADMIN";

  const [myOrg, organizations, announcements, congresses] = await Promise.all([
    db.organization.findFirst({ where: { id: session.organizationId } }),
    db.organization.findMany({ orderBy: { name: "asc" } }),
    db.federationAnnouncement.findMany({ orderBy: { createdAt: "desc" }, include: { postedBy: true }, take: 10 }),
    db.federationCongress.findMany({ orderBy: { number: "desc" }, include: { hostOrg: true } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="ASA Federation"
        description="The Association of Secretaries and Administrative Professionals, Asia Pacific — every member association, in one place."
        action={<PrintButton />}
      />

      <p className="hidden text-sm font-medium text-slate-700 print:block">{session.organizationName}</p>

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not save this."}
        </p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">About ASA</h2>
        <p className="mt-2 text-sm text-slate-600">
          Each national secretaries&apos; association runs its own members, dues, ledger, and committee,
          fully independently of the others — nothing below shares members, financial records, or any other
          per-organization data across borders. This page is the one deliberate exception: public profile
          information and institutional content meant to be seen across the whole federation.
        </p>
      </Card>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Member associations ({organizations.length})</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-2">Association</th>
              <th className="px-5 py-2">Country</th>
              <th className="px-5 py-2">Joined ASA</th>
              <th className="px-5 py-2">Website</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {organizations.map((org) => (
              <tr key={org.id} className={org.id === session.organizationId ? "bg-brand-50/40" : undefined}>
                <td className="px-5 py-2 font-medium text-slate-900">
                  {org.name}{" "}
                  {org.id === session.organizationId && <Badge tone="green">You</Badge>}
                </td>
                <td className="px-5 py-2 text-slate-600">{org.country ?? "—"}</td>
                <td className="px-5 py-2 text-slate-600">{org.foundedYear ?? "—"}</td>
                <td className="px-5 py-2">
                  {org.website ? (
                    <a href={org.website} target="_blank" rel="noreferrer" className="text-brand-700">
                      {org.website}
                    </a>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {isAdmin && (
        <Card className="p-5 print:hidden">
          <h2 className="text-sm font-semibold text-slate-900">Your association&apos;s federation profile</h2>
          <p className="mt-1 text-xs text-slate-500">
            Shown to every other member association above — not your member directory, ledger, or any other
            internal data.
          </p>
          <form action={updateOrgProfile} className="mt-3 flex flex-wrap items-end gap-3">
            <Field label="Website">
              <input
                name="website"
                type="url"
                placeholder="https://…"
                defaultValue={myOrg?.website ?? ""}
                className={inputClass}
              />
            </Field>
            <Field label="Year joined ASA">
              <input
                name="foundedYear"
                type="number"
                placeholder="e.g. 1990"
                defaultValue={myOrg?.foundedYear ?? ""}
                className={inputClass}
                style={{ width: 120 }}
              />
            </Field>
            <Button type="submit" variant="secondary">
              Save
            </Button>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Congress history</h2>
          <p className="text-xs text-slate-500">ASA&apos;s biennial Congress, hosted on rotation.</p>
        </div>
        {congresses.length === 0 ? (
          <EmptyState title="No Congress history recorded yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {congresses.map((c) => (
              <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">
                    {c.number}
                    {ordinalSuffix(c.number)} Congress — {c.year}
                  </p>
                  <p className="text-xs text-slate-500">
                    Hosted by {c.hostOrg?.name ?? c.hostCountry}
                    {c.theme && <> · {c.theme}</>}
                  </p>
                </div>
                {isSuperAdmin && (
                  <form action={deleteCongress.bind(null, c.id)} className="print:hidden">
                    <Button type="submit" variant="ghost">
                      Delete
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {isSuperAdmin && (
          <form
            action={createCongress}
            className="grid grid-cols-1 gap-3 border-t border-slate-100 p-5 sm:grid-cols-2 lg:grid-cols-3 print:hidden"
          >
            <Field label="Congress number">
              <input name="number" type="number" required className={inputClass} />
            </Field>
            <Field label="Year">
              <input name="year" type="number" required className={inputClass} />
            </Field>
            <Field label="Host country">
              <input name="hostCountry" required className={inputClass} />
            </Field>
            <Field label="Host association (optional)">
              <select name="hostOrgId" defaultValue="" className={inputClass}>
                <option value="">None on this system</option>
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Theme (optional)">
              <input name="theme" className={inputClass} />
            </Field>
            <Field label="Notes (optional)">
              <input name="notes" className={inputClass} />
            </Field>
            <div className="flex items-end sm:col-span-2 lg:col-span-3">
              <Button type="submit" variant="secondary">
                + Record Congress
              </Button>
            </div>
          </form>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-slate-900">Announcements</h2>
        </div>
        {announcements.length === 0 ? (
          <EmptyState title="No announcements yet" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {announcements.map((a) => (
              <li key={a.id} className="px-5 py-3 text-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-medium text-slate-900">{a.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-slate-600">{a.body}</p>
                    <p className="mt-1 text-xs text-slate-400">
                      {a.postedBy.name} · {a.createdAt.toLocaleDateString()}
                    </p>
                  </div>
                  {isSuperAdmin && (
                    <form action={deleteAnnouncement.bind(null, a.id)} className="print:hidden">
                      <Button type="submit" variant="ghost">
                        Delete
                      </Button>
                    </form>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}

        {isSuperAdmin && (
          <form action={postAnnouncement} className="space-y-3 border-t border-slate-100 p-5 print:hidden">
            <Field label="Title">
              <input name="title" required className={inputClass} />
            </Field>
            <Field label="Message">
              <textarea name="body" required rows={3} className={inputClass} />
            </Field>
            <Button type="submit">+ Post announcement</Button>
          </form>
        )}
      </Card>
    </div>
  );
}

function ordinalSuffix(n: number) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return "th";
  switch (n % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}
