import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { PageHeader, Card, Badge, Button, Field, inputClass } from "@/components/ui";
import { createStaffAccount, resetStaffPassword, changeStaffRole, removeStaffAccount } from "./actions";
import type { UserRole } from "@prisma/client";

const ROLE_LABEL: Record<UserRole, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  TREASURER: "Treasurer",
  COMMITTEE: "Committee",
};

const ROLE_TONE: Record<UserRole, "brand" | "blue" | "green" | "slate"> = {
  SUPER_ADMIN: "brand",
  ADMIN: "blue",
  TREASURER: "green",
  COMMITTEE: "slate",
};

const ERROR_MESSAGE: Record<string, string> = {
  missing: "Name and email are both required.",
  duplicate_email: "That email already has a staff login.",
  cant_remove_self: "You can't remove your own account from this page.",
  last_admin: "This organization needs at least one Admin — promote someone else first.",
};

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-LK", { year: "numeric", month: "short", day: "numeric" });
}

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; tempPassword?: string; forEmail?: string }>;
}) {
  const { error, tempPassword, forEmail } = await searchParams;
  const session = await requireAdmin();
  const isSuperAdmin = session.role === "SUPER_ADMIN";
  const roleOptions: UserRole[] = isSuperAdmin
    ? ["SUPER_ADMIN", "ADMIN", "TREASURER", "COMMITTEE"]
    : ["ADMIN", "TREASURER", "COMMITTEE"];

  const users = await db.user.findMany({
    where: { organizationId: session.organizationId },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff accounts"
        description="Who can log in to this system, and with what role — separate from committee roles under Our Team."
      />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Something went wrong."}
        </p>
      )}

      {tempPassword && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p className="font-medium">
            Temporary password for {forEmail} — share it with them directly, it won&apos;t be shown again:
          </p>
          <code className="mt-2 block w-fit rounded bg-white px-2 py-1.5 text-sm text-slate-800">{tempPassword}</code>
          <p className="mt-2 text-xs text-amber-700">
            They can change it themselves afterward from their account page.
          </p>
        </div>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Add a staff account</h2>
        <form action={createStaffAccount} className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Name">
            <input name="name" required className={inputClass} />
          </Field>
          <Field label="Email">
            <input name="email" type="email" required className={inputClass} />
          </Field>
          <Field label="Role">
            <select name="role" defaultValue="COMMITTEE" className={inputClass}>
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
          <Button type="submit">Create account</Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-2">Name</th>
              <th className="px-5 py-2">Email</th>
              <th className="px-5 py-2">Role</th>
              <th className="px-5 py-2">Since</th>
              <th className="px-5 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-5 py-2 text-slate-800">
                  {u.name}
                  {u.id === session.userId && <span className="ml-2 text-xs text-slate-400">(you)</span>}
                </td>
                <td className="px-5 py-2 text-slate-600">{u.email}</td>
                <td className="px-5 py-2">
                  {u.role === "SUPER_ADMIN" && !isSuperAdmin ? (
                    <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABEL[u.role]}</Badge>
                  ) : (
                    <form action={changeStaffRole.bind(null, u.id)} className="flex items-center gap-2">
                      <select
                        name="role"
                        defaultValue={u.role}
                        className="rounded-md border border-slate-300 px-2 py-1 text-xs"
                      >
                        {roleOptions.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABEL[r]}
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="text-xs font-medium text-brand-600 hover:underline">
                        Save
                      </button>
                    </form>
                  )}
                </td>
                <td className="px-5 py-2 text-slate-500">{fmtDate(u.createdAt)}</td>
                <td className="px-5 py-2 text-right">
                  <div className="flex justify-end gap-3">
                    <form action={resetStaffPassword.bind(null, u.id)}>
                      <button type="submit" className="text-xs font-medium text-slate-500 hover:text-slate-800">
                        Reset password
                      </button>
                    </form>
                    {u.id !== session.userId && (
                      <form action={removeStaffAccount.bind(null, u.id)}>
                        <button type="submit" className="text-xs font-medium text-red-500 hover:text-red-700">
                          Remove
                        </button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
