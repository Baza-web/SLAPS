import Link from "next/link";
import { requireMemberSession } from "@/lib/member-auth";
import { memberLogout } from "./actions";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const session = await requireMemberSession();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div>
            <Link href="/me" className="text-base font-semibold text-brand-700">
              SLAPS
            </Link>
            <span className="ml-2 text-sm text-slate-400">Member portal</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-slate-600">{session.name}</span>
            <form action={memberLogout}>
              <button type="submit" className="text-sm text-slate-500 hover:text-slate-800">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-6 py-8">{children}</main>
    </div>
  );
}
