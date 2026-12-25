import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { Sidebar } from "@/components/sidebar";
import { MobileNav } from "@/components/mobile-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <div className="flex min-h-screen bg-slate-50 print:bg-white">
      <Sidebar session={session} />
      <div className="min-w-0 flex-1 print:pl-0 md:pl-64">
        <MobileNav session={session} />
        <main className="mx-auto max-w-[1320px] px-4 py-6 print:p-0 sm:px-6 md:px-9 md:py-9">{children}</main>
      </div>
    </div>
  );
}
