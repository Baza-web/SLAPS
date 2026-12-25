import Link from "next/link";

const box = "mt-1.5 w-full rounded-lg border border-slate-400 bg-white px-3 py-2.5 text-base focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30";

/** The sign-in page for staff and the one for members. */
export function SignIn({ action, error, title, lead, other }: { action: (data: FormData) => void; error: boolean; title: string; lead: string; other: { ask: string; label: string; href: string } }) {
  return (
    <main className="grid min-h-dvh md:grid-cols-[1.1fr_1fr]">
      <div className="relative isolate overflow-hidden bg-ink px-6 pb-9 pt-7 text-white md:p-14">
        <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(80%_70%_at_100%_100%,rgba(201,128,31,.42),transparent_70%)]" />
        <p className="font-display text-3xl font-bold tracking-wider">
          SL<span className="text-brand-300">APS</span>
        </p>
        <p className="mt-6 max-w-md font-display text-4xl font-semibold leading-[1.04] [text-wrap:balance] md:mt-[20vh] md:text-6xl">Every member, meeting and rupee in one place</p>
        <p className="mt-5 hidden max-w-sm leading-relaxed text-slate-200 md:block">SLAAPS membership &amp; committee system</p>
      </div>
      <form action={action} className="w-full max-w-md self-center justify-self-center px-6 py-8">
        <h1>{title}</h1>
        <p className="mt-1.5 text-sm text-slate-500">{lead}</p>
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            That email and password don&apos;t match. Check both and try again.
          </p>
        )}
        <label className="mt-6 block text-sm font-medium text-slate-700">
          Email
          <input type="email" name="email" autoComplete="username" required className={box} />
        </label>
        <label className="mt-4 block text-sm font-medium text-slate-700">
          Password
          <input type="password" name="password" autoComplete="current-password" required className={box} />
        </label>
        <button type="submit" className="mt-6 min-h-[48px] w-full rounded-lg bg-brand-600 px-4 font-medium text-white shadow-gold transition-colors hover:bg-brand-700">
          Sign in
        </button>
        <p className="mt-5 text-center text-sm text-slate-500">
          {other.ask}{" "}
          <Link href={other.href} className="font-medium text-brand-700 underline underline-offset-4">
            {other.label}
          </Link>
        </p>
      </form>
    </main>
  );
}
