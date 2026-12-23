import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Badge, Button } from "@/components/ui";
import { importMembers } from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  missing_file: "Choose a CSV file first.",
  empty_file: "That file has no rows in it.",
  missing_name_column: 'The header row needs a "name" column.',
  no_tiers: "This organization has no membership tiers set up — add one under Hierarchy first.",
};

function parseList(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export default async function ImportMembersPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    created?: string;
    skipped?: string;
    warned?: string;
    skippedList?: string;
    warnedList?: string;
  }>;
}) {
  const { error, created, skipped, warned, skippedList, warnedList } = await searchParams;
  await requireSession();

  const skippedReasons = parseList(skippedList);
  const warnedReasons = parseList(warnedList);
  const hasResult = created !== undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Import members"
        description="Bring in an existing member list from a spreadsheet — export it to CSV first."
        action={
          <Link href="/members">
            <Button variant="secondary">← Back to Members</Button>
          </Link>
        }
      />

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Something went wrong."}
        </div>
      )}

      {hasResult && (
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-slate-900">Import result</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <Badge tone="green">{created} added</Badge>
            {Number(skipped) > 0 && <Badge tone="red">{skipped} skipped</Badge>}
            {Number(warned) > 0 && <Badge tone="amber">{warned} with a warning</Badge>}
          </div>

          {skippedReasons.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-700">Skipped rows{Number(skipped) > skippedReasons.length ? ` (first ${skippedReasons.length} of ${skipped})` : ""}:</p>
              <ul className="mt-1 space-y-1 text-xs text-red-600">
                {skippedReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {warnedReasons.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-medium text-slate-700">Warnings{Number(warned) > warnedReasons.length ? ` (first ${warnedReasons.length} of ${warned})` : ""}:</p>
              <ul className="mt-1 space-y-1 text-xs text-amber-600">
                {warnedReasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}

          {Number(created) > 0 && (
            <Link href="/members" className="mt-4 inline-block text-sm font-medium text-brand-700">
              View the directory →
            </Link>
          )}
        </Card>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Expected columns</h2>
        <p className="mt-1 text-xs text-slate-500">
          The first row must be a header. Only <code className="rounded bg-slate-100 px-1">name</code> is required —
          every other column is optional.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="text-left text-xs">
            <thead className="text-slate-500">
              <tr>
                {["name", "email", "phone", "address", "jobTitle", "tier", "status"].map((c) => (
                  <th key={c} className="pr-6 pb-1 font-medium">
                    <code className="rounded bg-slate-100 px-1">{c}</code>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-slate-700">
              <tr>
                <td className="pr-6 py-0.5">Jane Silva</td>
                <td className="pr-6 py-0.5">jane@example.com</td>
                <td className="pr-6 py-0.5">0771234567</td>
                <td className="pr-6 py-0.5">12 Galle Rd, Colombo</td>
                <td className="pr-6 py-0.5">Executive Secretary</td>
                <td className="pr-6 py-0.5">Associate</td>
                <td className="pr-6 py-0.5">ACTIVE</td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-500">
          <li>
            <code className="rounded bg-slate-100 px-1">tier</code> must match one of this organization&apos;s Hierarchy
            tiers by name (case-insensitive) — an unmatched or blank tier falls back to the first tier in rank order,
            and is reported as a warning, not a failure.
          </li>
          <li>
            <code className="rounded bg-slate-100 px-1">status</code> must be ACTIVE, LAPSED, or PENDING — anything
            else defaults to PENDING.
          </li>
          <li>A row with an email already in the directory (or repeated earlier in the same file) is skipped, not overwritten.</li>
          <li>Rows missing a name are skipped.</li>
        </ul>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Upload</h2>
        <form action={importMembers} encType="multipart/form-data" className="mt-3 flex flex-wrap items-center gap-3">
          <input
            type="file"
            name="file"
            accept=".csv,text/csv"
            required
            className="block text-sm text-slate-700 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-2 file:text-sm file:font-medium file:text-slate-700 hover:file:bg-slate-50"
          />
          <Button type="submit">Import</Button>
        </form>
      </Card>
    </div>
  );
}
