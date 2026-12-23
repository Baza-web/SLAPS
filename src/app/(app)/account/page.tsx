import { requireSession } from "@/lib/auth";
import { PageHeader, Card, Field, inputClass, Button } from "@/components/ui";
import { changeMyPassword } from "../users/actions";

const ERROR_MESSAGE: Record<string, string> = {
  too_short: "New password must be at least 8 characters.",
  mismatch: "New passwords don't match.",
  wrong_current: "Current password is incorrect.",
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { error, notice } = await searchParams;
  const session = await requireSession();

  return (
    <div className="max-w-lg space-y-6">
      <PageHeader title="Your account" description={`${session.name} · ${session.email}`} />

      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {ERROR_MESSAGE[error] ?? "Something went wrong."}
        </p>
      )}
      {notice === "password_changed" && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Password updated.</p>
      )}

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-slate-900">Change password</h2>
        <form action={changeMyPassword} className="mt-3 space-y-3">
          <Field label="Current password">
            <input type="password" name="currentPassword" required className={inputClass} />
          </Field>
          <Field label="New password">
            <input type="password" name="newPassword" minLength={8} required className={inputClass} />
          </Field>
          <Field label="Confirm new password">
            <input type="password" name="confirm" minLength={8} required className={inputClass} />
          </Field>
          <Button type="submit">Update password</Button>
        </form>
      </Card>
    </div>
  );
}
