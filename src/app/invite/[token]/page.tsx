import { db } from "@/lib/db";
import { acceptInvite } from "./actions";

const ERROR_MESSAGE: Record<string, string> = {
  too_short: "Password must be at least 8 characters.",
  mismatch: "Passwords don't match.",
  invalid: "This invite link is invalid, expired, or already used.",
  email_taken: "This email already has a login. Ask your Secretary or Treasurer for help.",
};

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const { error } = await searchParams;

  const invite = await db.memberInvite.findUnique({ where: { token }, include: { member: true } });
  const valid = invite && !invite.usedAt && invite.expiresAt > new Date();

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-semibold text-brand-700">SLAPS</h1>
        <p className="mt-1 text-sm text-slate-500">Set up your member login</p>

        {!valid ? (
          <p className="mt-6 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {ERROR_MESSAGE.invalid}
          </p>
        ) : (
          <form action={acceptInvite.bind(null, token)}>
            <p className="mt-4 text-sm text-slate-700">
              Welcome, <span className="font-medium">{invite.member.name}</span>. Choose a password to activate
              your account.
            </p>

            {error && (
              <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
                {ERROR_MESSAGE[error] ?? "Something went wrong."}
              </p>
            )}

            <label className="mt-6 block text-sm font-medium text-slate-700">
              Password
              <input
                type="password"
                name="password"
                minLength={8}
                required
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <label className="mt-4 block text-sm font-medium text-slate-700">
              Confirm password
              <input
                type="password"
                name="confirm"
                minLength={8}
                required
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </label>

            <button
              type="submit"
              className="mt-6 w-full rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Activate account
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
