import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { logout } from "./actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div>
          <p className="font-semibold text-brand-700">SLAPS</p>
          <p className="text-xs text-slate-500">
            {session.name} · {session.role}
          </p>
        </div>
        <form action={logout}>
          <button className="text-sm text-slate-500 hover:text-slate-800" type="submit">
            Sign out
          </button>
        </form>
      </header>
      <main className="px-6 py-8">{children}</main>
    </div>
  );
}
