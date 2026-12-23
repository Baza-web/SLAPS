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
      <div className="flex-1 print:pl-0 md:pl-64">
        <MobileNav />
        <main className="px-6 py-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
