import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card, Button, Field, inputClass, EmptyState } from "@/components/ui";
import { createBranch, deleteBranch } from "../actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Name, latitude, and longitude are required.",
  duplicate: "A branch with that name already exists.",
  has_meetings: "This branch has meetings recorded against it and can't be deleted.",
};

export default async function BranchesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await requireAdmin();
  const branches = await db.branch.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branches"
        description="Venues with a geofence — members can only check in to a meeting from within a branch's radius."
        action={
          <Link href="/attendance">
            <Button variant="secondary">← Attendance</Button>
          </Link>
        }
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Could not save this branch."}
        </p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Add branch</h2>
        <p className="mt-1 text-xs text-slate-500">
          Get the venue's coordinates from a maps app (long-press the pin → copy coordinates), or
          open this page on your phone while standing there and use your device's current
          location.
        </p>
        <form action={createBranch} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Name">
            <input name="name" placeholder="e.g. SLAAPS Office — Colombo" required className={inputClass} />
          </Field>
          <Field label="Address (optional)">
            <input name="address" className={inputClass} />
          </Field>
          <Field label="Latitude">
            <input name="latitude" type="number" step="any" required className={inputClass} />
          </Field>
          <Field label="Longitude">
            <input name="longitude" type="number" step="any" required className={inputClass} />
          </Field>
          <Field label="Check-in radius (meters)">
            <input name="radiusMeters" type="number" defaultValue={150} required className={inputClass} />
          </Field>
          <div className="flex items-end">
            <Button type="submit">+ Add branch</Button>
          </div>
        </form>
      </Card>

      {branches.length === 0 ? (
        <EmptyState title="No branches yet" description="Add one above before scheduling a meeting." />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-2">Name</th>
                <th className="px-5 py-2">Coordinates</th>
                <th className="px-5 py-2">Radius</th>
                <th className="px-5 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branches.map((b) => (
                <tr key={b.id}>
                  <td className="px-5 py-2">
                    <p className="font-medium text-slate-900">{b.name}</p>
                    {b.address && <p className="text-xs text-slate-500">{b.address}</p>}
                  </td>
                  <td className="px-5 py-2 font-mono text-xs text-slate-600">
                    {b.latitude.toFixed(5)}, {b.longitude.toFixed(5)}
                  </td>
                  <td className="px-5 py-2 text-slate-600">{b.radiusMeters} m</td>
                  <td className="px-5 py-2 text-right">
                    <form action={deleteBranch.bind(null, b.id)}>
                      <Button type="submit" variant="ghost">
                        Delete
                      </Button>
                    </form>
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
