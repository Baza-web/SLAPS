import Link from "next/link";
import { SlapsLogo } from "@/components/logo";
import { requireMemberSession } from "@/lib/member-auth";
import { memberLogout } from "./actions";

export default async function MemberLayout({ children }: { children: React.ReactNode }) {
  const session = await requireMemberSession();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b-2 border-brand-600 bg-ink px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-2xl items-center justify-between">
          <div>
            <Link href="/me" className="inline-flex align-middle text-white">
              <SlapsLogo size={36} />
            </Link>
            <span className="ml-2 text-sm text-ink-faint">Member portal</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-ink-soft sm:inline">{session.name}</span>
            <form action={memberLogout}>
              <button type="submit" className="min-h-[44px] rounded-lg px-3 text-sm font-medium text-white hover:bg-white/10">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-7 sm:px-6">{children}</main>
    </div>
  );
}
