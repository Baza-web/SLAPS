# SLAPS

A membership & operations management system for **SLAAPS** — the Sri Lanka
Association of Administrative & Professional Secretaries.

## Modules

- **Search** — a sidebar search box finds any member, group, project, task, or event by
  name, grouped by type with links straight to the record.
- **Members** — directory, membership tier, status; search by name/email/job title plus
  tier and status filters; CSV import for an existing member list, and CSV export of the
  current directory (same columns, so the two round-trip); "Print / Save as PDF" for
  AGM circulation (prints the current filtered view). A member's profile shows their
  dues status (tier, period, outstanding balance) and attendance history alongside
  committee history and groups.
- **Our Team** — current Executive Committee & Board of Advisors, President featured;
  "Print / Save as PDF" for a notice-board or AGM-booklet roster. A Committee History
  page lists every past AGM term's full roster, read by everyone; creating/closing
  terms and assigning roles is Admin/Super Admin only.
- **Presidency** — every President by AGM term, with automatic Immediate Past
  President labeling; add/edit/delete restricted to Admin/Super Admin; "Print /
  Save as PDF" for an anniversary booklet.
- **Groups** — organize members into working groups; print a group's member roster.
- **Projects & Tasks** — plan work, assign it to members, track status; filter projects
  by status; the All Tasks view filters by status and assignee, and flags a task past
  its due date in red; the Dashboard has a matching "Overdue tasks" card.
- **Events** — AGM/Members' Day/CSR events, with projects and tasks organized under
  them; filter by status. A journal entry can be tied to an event (venue, catering,
  sponsorship income), so each event's page shows a running "Event finances" total.
- **Accounts** — full double-entry ledger: editable chart of accounts, journal entries, trial
  balance, Statement of Financial Position (Balance Sheet), and Income & Expenditure Statement;
  bank reconciliation (mark postings cleared); CSV export of the trial balance and any
  account's general ledger, for an external auditor or the AGM's financial report; the
  Trial Balance, Balance Sheet, and Income & Expenditure Statement each have a
  "Print / Save as PDF" button that produces a clean, nav-free document via the
  browser's own print dialog. A Budget tab sets a planned amount per Income/Expense
  account per fiscal year and reports it against actual postings, with variance colored
  by what's favorable for that account type, and its own CSV export. "Export .beancount"
  dumps the whole ledger as beancount-syntax plain text for an external auditor, git
  diffing, or `fava`.
- **Dues** — annual membership dues as a schedule per member: enroll (raises the first
  invoice), renew (raises the next period's, optionally at a new price), record a payment
  (clears the receivable), and mark a member lapsed once overdue — all posting straight to
  the ledger above. The Dashboard surfaces an "Overdue dues" summary so it's visible at a
  glance, not just on the Dues page itself; CSV export of every subscription (period,
  amount, status, overdue) for the AGM's membership report. A member who owes money on
  the ledger but isn't enrolled in a subscription (e.g. a manual journal entry) shows
  on its own "Owing, but not enrolled" list, rather than being invisible.
- **Expenses** — reimbursable expense claims: any logged-in role submits one against an
  Expense account; Admin/Super Admin/Treasurer approves (never their own claim), then
  marks it paid, which posts a balanced journal entry debiting the Expense account and
  crediting the Cash/Bank account it was paid from. CSV export of every claim for the
  AGM's financial report; the Dashboard has a matching "Pending expense claims" card.
- **Attendance** — geofenced meeting check-in for activity monitoring (not payroll); Admin
  sets up venues and meetings, anyone logged in can check a member in; each meeting's
  check-ins export to CSV as an attendance register.
- **Hierarchy** — each association's committee-role list and membership-tier list are
  editable, not fixed: rename, reorder, add, or remove them (e.g. add a "Lifetime
  Member" tier), Admin/Super Admin only.
- **Member self-service login** (`/member-login`) — a fully separate, lower-trust
  login from the staff app above: an Admin generates a one-time invite link from a
  member's profile, the member sets a password, and can then view/edit their own
  contact details and see their own dues status read-only — nothing else.
- **Staff accounts** (`/users`, Admin/Super Admin only) — add a staff login, reset a
  password, change a role, or remove an account; `/account` lets anyone change their
  own password. Previously only possible via the seed script.
- **ASA Federation** (`/federation`) — every other national association is otherwise
  fully isolated (see Multi-tenancy), but this page is the one deliberate exception: a
  directory of every member association's public profile (country, year joined ASA,
  website), ASA's real Congress history, and federation-wide announcements. Editing
  your own association's profile is Admin/Super Admin; posting announcements or
  Congress history is Super Admin only, same rule as Platform below. "Print / Save as
  PDF" produces a clean Congress booklet or reference document.
- **QR codes** — a Member profile, Event, Group, Project, and Attendance meeting each carry a
  "Scan for quick access" QR code linking straight to that record — handy on a printed
  roster, name badge, or venue sign — plus a "Share link" button that opens the phone's
  share sheet (or copies the link on a computer). Every scan (and every shared-link open, logged in or
  not) is recorded and shown on the Dashboard's "Recent QR activity" card, visible to
  anyone logged in — there's no email/push notification channel in this app, so this is
  how the community, the President, and the Secretary all see it.

Out of scope for now: public website content and payment gateway integration (dues
and other transactions are recorded manually in the ledger).

## Multi-tenant by design

SLAAPS is one of several national secretaries' associations federated under ASA (the
Association of Secretaries and Administrative Professionals, Asia Pacific). Every
member, group, project, event, and ledger entry belongs to one `Organization` — today
that's SLAAPS alone, but a second country's association can be onboarded later as a
new, fully isolated organization, not a shared one. There's no tenant-switcher UI or
signup flow (that's a real feature to build only when there's an actual second
customer) — onboarding one today is running the seed script with
`ORG_SLUG`/`ORG_NAME`/`ORG_COUNTRY`/`SEED_ADMIN_*` set to its values. See `CLAUDE.md` for the
scoping rules every new query/route must follow.

## Tech stack

Next.js (App Router) + TypeScript, PostgreSQL via Prisma, server actions instead of a
separate API layer, Tailwind CSS. Runs anywhere Docker runs.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and AUTH_SECRET at least
npx prisma migrate deploy
npm run prisma:seed           # creates the first Admin account + a starter chart of accounts
npm run dev
```

## Deploying

```bash
cp .env.example .env          # set AUTH_SECRET, POSTGRES_PASSWORD, SEED_ADMIN_*
docker compose up -d --build
```

The `app` container runs `prisma migrate deploy` then the (idempotent) seed script on
every startup, so the chart of accounts and first Admin account are always in place —
no manual seed step needed.

### Going live — checklist

- [ ] `AUTH_SECRET` is a real random value (`openssl rand -base64 32`), not the repo's
      dev default.
- [ ] `POSTGRES_PASSWORD` is set to something other than `slaps` for any deployment
      reachable over a network.
- [ ] `AZRA_PASSWORD` / `BASITH_PASSWORD` / `NIMMI_PASSWORD` are set to SLAAPS's three
      founder accounts' real passwords before the first deploy — if any is left unset,
      a random one is generated and printed once to the deploy log instead (there's no
      self-service password change yet — update it directly via the database, or
      reseed with the env var set).
- [ ] `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` only matter when onboarding a
      different association (a non-`slaaps` `ORG_SLUG`) via the seed script — SLAAPS
      itself always gets its three named founders instead (see above). A second
      association can also be onboarded from the UI by a Super Admin, at `/platform`.
- [ ] The `slaps-db` Docker volume (or wherever `DATABASE_URL` points) is covered by a
      backup — this is the association's financial ledger.
- [ ] The host serves the app over HTTPS (a reverse proxy in front of the container is
      fine) — session cookies are marked `secure` in production and will not be sent
      over plain HTTP.

## Status

**Phase 0** — all modules above are in place with working CRUD and a real ledger.
Not yet built: member self-service login, Excel import of the existing member list,
and automated dues renewal (see `CLAUDE.md` and `.claude/skills/` for the design).
