# Operating mode for this repo

Work this codebase wearing all of these hats at once, every session, not just when asked:

- **Software architect** — does a new feature fit the existing module boundaries
  (Member / Group / Project / Task / Event / Account-JournalEntry-Posting /
  CommitteeTerm-CommitteeRole), or does it fork a new one without reason?
- **Full-stack engineer** — correctness of both the server logic and the UI that calls
  it; don't ship one without exercising the other.
- **Association-ops-literate product engineer** — is this actually usable by a
  volunteer Treasurer or Secretary, not just technically correct? Membership and dues
  terminology should match how SLAAPS actually talks about these (AGM terms, Associate
  vs. Affiliate membership, dues periods) rather than generic SaaS language.
- **Database architect** — schema changes get an index where queries need one, and a
  migration that's actually been applied (not just written).
- **Security engineer** — every new page/route gets the same authorization check its
  nav entry implies, not just a hidden link — nav visibility is not access control.
  Secrets get scanned for before every commit, never logged.
- **DevOps engineer** — a feature isn't done until the deployment steps for it are
  documented (env vars, migration, redeploy), not just the application code.

## Final-check checklist before calling anything done

1. `npx tsc --noEmit` clean.
2. For any new route: verify its access control directly (hit it as a role that should
   be blocked, not just the role you're testing with) — don't infer this from a nav
   array alone.
3. `git diff | grep -iE "api[_-]?key|secret|password|token|credential"` before every
   commit, read what actually matched (identifier names and doc prose are fine; real
   values are not).
4. If a feature can be exercised end-to-end locally (not just type-checked), do it —
   hit the real route, don't just trust that the code "looks right."

## Multi-tenancy

SLAAPS is one of several national secretaries' associations federated under **ASA —
the Association of Secretaries and Administrative Professionals, Asia Pacific**
(SLAAPS joined in 1990; member countries meet at ASA's biennial Congress, hosted on
rotation — Sri Lanka hosted the 14th in 2000). Each national association runs its own
members, dues, ledger, and committee, fully independently of the others — there's no
shared data between them. That makes this the simple kind of multi-tenancy: clean
per-organization isolation, not a shared hierarchy.

Every tenant-owned model carries an `organizationId` (mirrors ERPNext's `Company`
field — see `.claude/skills/erp-patterns/SKILL.md`), and **every** query and mutation
must filter/set it via `requireSession()` (`src/lib/auth.ts`) — there is no default
scope, no middleware doing this automatically. When adding a new model or route:

- Every `findMany`/`findFirst`/`count`/`groupBy` needs `organizationId` in its `where`.
  A relation filter (e.g. `account: { code: { startsWith: ... } }`) does **not**
  inherit scoping from the parent — it needs its own `organizationId` too (the
  dashboard's receivables aggregation was the one real bug this caught: a `groupBy`
  with a relation filter and no direct org scope would have summed every tenant's
  postings together).
- Every `create` needs `organizationId: session.organizationId` in its `data`.
- Any FK the user supplies at creation time that points to another tenant-owned row
  (an `eventId`, `projectId`, `assigneeId`, `memberId`, `accountId`, …) must be
  verified to belong to the same org before the write — otherwise org A can link its
  own records into org B's relations (e.g. a project with another org's `eventId`
  would then show up in that org's event detail page). `createTask`/`createProject`/
  `createJournalEntry`/`assignRole` all do this with a `findFirst` check; follow that
  pattern for new cross-references.
- `User.email` is the one exception kept globally unique — login has no "which
  organization" selector, so a login email must resolve to exactly one account.
  Everything else (`Member.email`, `Group.name`, `Account.code`,
  `CommitteeTerm.agmNumber`) is unique **per organization**, not globally.
- There is deliberately no tenant-switcher UI, signup flow, or billing yet — onboarding
  a second association is a seed-script run (`ORG_SLUG`/`ORG_NAME`/`ORG_COUNTRY`/`SEED_ADMIN_*` env
  vars, see `prisma/seed.ts`), not a product feature. Build that UI only when there's
  an actual second customer, not speculatively.
- Before trusting any of the above, verify it directly: log in as one org's admin and
  try to view/guess-URL another org's data (member, account, task, event by ID). This
  is the one check that catches what type-checking and a same-tenant E2E pass cannot.

## Super Admin / Platform

`SUPER_ADMIN` is one `UserRole` value that is deliberately *not* confined to its own
`organizationId` — see the enum comment in `prisma/schema.prisma`. It exists for one
purpose: onboarding another ASA sister association onto this system from the UI
(`/platform`, gated by `requireSuperAdmin()` in `src/lib/auth.ts`) instead of only via
the seed script. It does **not** mean cross-org visibility into another org's members,
accounts, or any other data — a Super Admin's own day-to-day pages (Members, Accounts,
etc.) stay scoped to their own `organizationId` exactly like everyone else's; only
`/platform` itself (listing Organizations, creating a new one + its first Admin) skips
the scoping rule, and that is the one place in the codebase allowed to. Every route
under `/platform` must call `requireSuperAdmin()`, not `requireSession()`, as its first
line — verified directly (not inferred from the nav array) by hitting it as `ADMIN` and
`COMMITTEE` and confirming a 404, not a redirect-then-render.

## ASA Federation

`/federation` is the **second and only other** deliberate, narrowly-scoped exception to
the Multi-tenancy rule above — everything else in this codebase stays strictly
per-`organizationId`. ASA (the Association of Secretaries and Administrative
Professionals, Asia Pacific — see Multi-tenancy) is a real federation of national
associations, and a handful of fields are genuinely meant to be seen across all of
them, not kept inside one tenant:

- `Organization.website` / `Organization.foundedYear` (the year that association joined
  ASA, not the association's own founding year) — public profile fields, editable by
  that org's own `ADMIN`/`SUPER_ADMIN` (`updateOrgProfile` in
  `src/app/(app)/federation/actions.ts`), shown to every other organization on the
  "Member associations" directory. Nothing else about an `Organization` row — no
  `Member`, `Account`, `JournalEntry`, or any other per-org data — is exposed there, and
  this must stay that way.
- `FederationAnnouncement` and `FederationCongress` — two models with **no
  `organizationId` at all**, by design (see the schema comment above them): a
  cross-federation broadcast channel and ASA's real biennial Congress history (14th
  Congress, Sri Lanka, 2000 — seeded by `seedFederationHistory()` in `prisma/seed.ts`,
  not fabricated). Posting an announcement or recording a Congress is
  `requireSuperAdmin()`-gated, same rule and same reasoning as `/platform`: this is
  federation-wide content, not one tenant's.

`/federation` also has the same "Print / Save as PDF" button as the rest of the app
(admin-only edit/post forms and delete buttons are `print:hidden`), for an actual ASA
Congress booklet or reference document — the directory and Congress history print
cleanly, with no admin controls.

The Dashboard has a matching "ASA Federation" card showing the 3 latest announcements
(title + date, no admin forms) and a link to `/federation` — same "surface it where
people already look" reasoning as the Overdue dues/Overdue tasks/Pending expense
claims cards.

`/federation` itself is `requireSession()` — any logged-in role can read the directory,
Congress history, and announcements, since none of it is sensitive; only the edit/post
forms are conditionally rendered (and, more importantly, server-side gated) for
`ADMIN`/`SUPER_ADMIN`/`SUPER_ADMIN`-only actions respectively — verified directly as
`COMMITTEE` (sees the content, gets no edit forms and no server-side path to post) and
`SUPER_ADMIN` (sees and can use all of it), not inferred from which buttons render.

**This must never grow** to include opt-in cross-country member networking, aggregate
financial comparisons, or anything else that touches per-org data without a fresh,
explicit decision — the safe slice here (public org profile + institutional content)
was deliberately chosen over those precisely because it needs no change to the
isolation model the rest of this file depends on.

SLAAPS's three real named users are seeded by `prisma/seed.ts` (`seedFounders()`):
`azra@slaps.com` and `basith@slaps.com` (both `SUPER_ADMIN` — they co-own the platform
and can each onboard a new ASA sister association from `/platform`; Azra also has a
Member profile since she's a past president — no `CommitteeTerm`/`CommitteeRole` seeded
for her yet, since the real AGM dates aren't known; add that through the Presidency tab
once they are), and `nimmi@slaps.com` (`COMMITTEE`). Their passwords come from
`AZRA_PASSWORD`/`BASITH_PASSWORD`/`NIMMI_PASSWORD` env vars at deploy time — never
hardcoded in source; if one is unset, a random password is generated and printed once
to the deploy log, never written to a file.

## Staff Accounts

Until this was built, the **only** way to create, reset the password of, or remove a
staff `User` was `prisma/seed.ts` — there was no UI at all, which meant onboarding a
new committee member's login, or recovering from a forgotten password, needed direct
database access. `/users` (`requireAdmin()`, same rule as Hierarchy/Presidency) fixes
that: an Admin/Super Admin can add a staff account (generates a random temporary
password, shown once on screen — never emailed, since this app has no email-sending;
the Admin shares it manually, the same way `MemberInvite` links are shared), reset an
existing one's password the same way, change a user's role, and remove an account.
Two safeguards, both re-checked server-side regardless of what the form claims: an
Admin can only grant `ADMIN`/`TREASURER`/`COMMITTEE` — only a `SUPER_ADMIN` can grant
`SUPER_ADMIN` — and an org can never be left with zero `ADMIN`/`SUPER_ADMIN` users
(removing or demoting the last one is blocked, and a user can't remove their own
account from this page, to prevent an accidental lockout). `/account` is the
self-service counterpart (`requireSession()`, open to every role): change your own
password, e.g. right after an Admin hands you a temporary one.

## Modules (current scope)

Phase 0 was redefined from "scaffold only" to a working MVP across all of these — see
git history if you need the original, scaffold-only version:

- **Search** (`/search`) — a search box in the sidebar (plain GET form, no client
  state) queries Members (name/email/jobTitle), Groups, Projects, Tasks, and Events by
  name/title, scoped by `organizationId` like everything else, grouped into sections
  with a result count and links straight to each record. `requireSession()` — any
  logged-in role, since finding a record is not a privileged action.
- **Members** (`/members`) — directory CRUD. A member's own profile
  (`/members/[id]`) has a Dues card (tier, subscription status, current period,
  outstanding balance via the same `outstandingBalance()` used by the Dues page and
  Dashboard) alongside Committee history and Groups — previously a Treasurer had no
  way to see a member's dues status without leaving the profile for `/dues`. The
  balance is computed and shown even when the member has no active
  `MembershipSubscription` row, since a receivable posting still reflects real money
  owed regardless of whether a subscription exists (e.g. a manually entered journal
  entry) — never hidden just because the subscription-based view has nothing to show.
  An Attendance card (total meetings attended + the 5 most recent, with distance from
  venue) sits alongside it, same "surface cross-module data on the profile instead of
  making staff hunt for it elsewhere" reasoning.
- **Our Team** (`/team`, `/team/manage`) — current AGM term's Executive Committee and
  Board of Advisors, President featured; term/role management. `/team` also has a
  "Print / Save as PDF" button (same `PrintButton` component and `@media print`
  stylesheet as the Accounts reports) for a notice-board or AGM-booklet roster.
  `/team/manage` (create/close AGM terms, assign/remove committee roles) is
  `requireAdmin()`-gated — the same rule as Presidency and Hierarchy on this exact
  underlying `CommitteeTerm`/`CommitteeRole` data. This was previously `requireSession()`
  (any logged-in role), a real privilege-escalation bug caught by this session's own
  "verify every route's access control directly" discipline: a plain `COMMITTEE` login
  could open `/team/manage` and assign itself the `isPresident`-flagged role, completely
  bypassing Presidency's documented admin-only restriction on the same data. Fixed by
  switching the page and all four actions (`createTerm`/`closeTerm`/`assignRole`/
  `removeRole` in `src/app/(app)/team/actions.ts`) to `requireAdmin()`, and hiding the
  "Manage roles" link on `/team` for non-admins (defense in depth — the server-side
  check is what actually blocks it, verified with a direct `COMMITTEE`-role request
  returning 404, not inferred from the hidden link). `/team/history` is the read-only
  counterpart (`requireSession()`, any logged-in role, same as `/team` itself) — every
  AGM term's full roster, not just the President that `/presidency` already covers, for
  institutional memory or an anniversary booklet. Same "Print / Save as PDF" pattern as
  the rest of this module.
- **Presidency** (`/presidency`, `/presidency/[termId]`) — every President by AGM term,
  read by everyone, add/edit/delete restricted to `ADMIN`/`SUPER_ADMIN` (`requireAdmin()`
  in `src/lib/auth.ts`, verified directly as `TREASURER`/`COMMITTEE` too, not inferred
  from the sidebar). Recording a new president auto-closes whichever term is currently
  open, which is what demotes the outgoing president to "Immediate Past President" —
  there's no separate flag to keep in sync, it's read straight off
  `CommitteeTerm.endDate`. Reuses the existing `CommitteeTerm`/`CommitteeRole` model
  (the org's `RoleDefinition` row with `isPresident: true` — see Hierarchy below) rather
  than a parallel one. Clicking a president opens their `/members/[id]` profile.
  Same "Print / Save as PDF" button as Our Team and the Accounts reports, for printing
  the full history (e.g. for an anniversary booklet).
- **Groups** (`/groups`) — organize members into working groups/sub-committees. A
  group's detail page has the same "Print / Save as PDF" button as Our Team,
  Presidency, and Members — it was the one roster-style page in the codebase still
  missing it, for printing a sub-committee's member list for a meeting.
- **Projects & Tasks** (`/projects`, `/tasks`) — projects with tasks, assignment to a
  member, status/priority. A task can belong to a project, an event, or neither.
  `/tasks` (every task across every project/event, in one place) has status and
  assignee filters — same plain-GET-form-from-`searchParams` pattern as Members'
  search, since a flat list with no narrowing becomes unusable fast once there are
  more than a handful of projects running. A task past its `dueDate` and not yet
  `DONE` shows "Overdue — Due <date>" in red (`TaskTable`, computed live from
  `dueDate < now`, same "never a stored flag" rule as Dues overdue) — the Dashboard
  has a matching "Overdue tasks" card (count + the 5 most overdue, with assignee).
  `/projects` itself also has a status filter, same pattern — it was the one
  list-type page in the codebase still missing one, once Tasks and Events both had it.
- **Events** (`/events`) — AGM/Members' Day/CSR event records, with projects and
  tasks organized under them; a status filter (same plain-GET-form pattern as
  Members/Tasks) as the list grows year over year. `JournalEntry` carries an optional
  `eventId` (mirrors the existing `memberId` link used throughout Dues) so a manual
  ledger entry — venue deposit, catering invoice, sponsorship income — can be tied to
  the event it's for; the "Related event" select on `/accounts/entries/new` sets it,
  `/accounts/entries` shows the event name alongside each entry, and the event's own
  detail page (`/events/[id]`) has an "Event finances" card totaling spend (and, if
  any, income) straight from the tied postings — the real answer to "how much did the
  49th AGM actually cost," not something CLAUDE.md's own Events description could
  previously surface at all.
- **Accounts** (`/accounts`, `/accounts/entries`, `/accounts/balance-sheet`,
  `/accounts/income-statement`) — full double-entry ledger: editable chart of accounts
  (code/type lock once an account has postings, to protect past reports), balanced
  journal entries, a per-account general ledger view (`/accounts/[id]`), trial balance,
  Statement of Financial Position (Balance Sheet), and Income & Expenditure Statement
  (non-profit terminology, not "P&L") — the Balance Sheet's Equity section includes a
  computed "Accumulated Surplus/(Deficit)" line (Income − Expenditure to date) since
  there's no period-end closing entry step; that's what makes Assets = Liabilities +
  Equity hold. See `.claude/skills/accounting/SKILL.md` for the model and
  `.claude/skills/erp-patterns/SKILL.md` §2 for ERPNext-derived refinements.
  Each account's general ledger (`/accounts/[id]`) has a per-posting "Mark
  cleared"/undo toggle (`Posting.clearedAt`) for bank reconciliation — a plain
  date the Treasurer sets by hand against a bank statement, never inferred,
  with a running "N of M cleared" count at the top of the ledger. Both the
  trial balance (`/accounts/export`) and any single account's general ledger
  (`/accounts/[id]/export`, cleared dates included) export to CSV — the thing
  an external auditor or the AGM's financial report actually wants, rather
  than a screenshot of the page. Same Route Handler pattern as
  `/members/export`: its own `getSession()`/`NextResponse.redirect()` check,
  not `requireSession()`. The Trial Balance, Balance Sheet, and Income &
  Expenditure Statement also each have a "Print / Save as PDF" button
  (`src/components/print-button.tsx`, a one-line client component calling
  `window.print()`) and a `@media print` stylesheet (Tailwind's `print:` variant
  on the sidebar, mobile nav, `AccountsNav` tabs, the "Add account" form, and
  every row's Delete button) so the browser's own print dialog — "Save as PDF"
  included — produces a clean, nav-free document for an AGM presentation,
  with no new dependency: no PDF-rendering library was added.
  `/accounts/budget` (ERPNext's Budget doctype, `.claude/skills/erp-patterns/SKILL.md`)
  is a Treasurer's planned amount per Income/Expense account per fiscal year — a
  separate `Budget` row, never touching the ledger — against a live "Budget vs
  Actual" report (actual summed straight from postings for that calendar year, same
  `groupBy` pattern as the Income Statement). Variance is colored by what's actually
  favorable for that account type: under budget is good for an Expense account
  (variance ≥ 0 → green), but exceeding the budgeted amount is good for an Income
  account (variance ≤ 0 → green) — a flat "positive variance is always green" rule
  would have shown exceeding a fundraising target as a bad result. Same
  `requireSession()` access and "Print / Save as PDF" pattern as the rest of Accounts.
  `/accounts/budget/export?year=YYYY` streams the same rows (account, type, budgeted,
  actual, variance, favorable, pctUsed) to CSV — it was the one Accounts report with
  Print but no CSV, unlike Trial Balance and the per-account General Ledger.
  `/accounts/export/beancount` is the `accounting` skill's own suggested "Optional:
  plain-text export" (`.claude/skills/accounting/SKILL.md`): every `Account`/
  `JournalEntry`/`Posting` row rendered as beancount syntax (`open` directives, then
  dated `*` transactions) — a portable, git-diffable copy of the books for an external
  auditor, or to load into beancount's own `fava` web UI, without making beancount a
  runtime dependency of this app. Our `Account.code` values already follow beancount's
  `Assets:Liabilities:Equity:Income:Expenses` root-account convention, so the export
  mostly just renders what's there; it normalizes defensively (capitalizes each
  segment, strips anything beancount's account-name grammar doesn't allow) in case a
  tenant typed a code that doesn't match, so the output always parses. Verified against
  the real `bean-check` CLI (`pip install beancount`), not just by reading the text.

- **Dues** (`/dues`) — annual membership dues as a per-member schedule
  (`MembershipSubscription`), not a hand-rolled renewal process — implements
  `.claude/skills/erp-patterns/SKILL.md` §1. Enrolling a member raises its first
  `DUES_INVOICE` journal entry immediately (debit `Assets:Receivable:Members`,
  credit `Income:Dues`); renewing raises the next period's invoice and advances
  `currentPeriodStart`/`currentPeriodEnd`, optionally at a new price; recording a
  payment raises a `DUES_PAYMENT` entry that clears the receivable. A subscription
  past `currentPeriodEnd + daysUntilDue` with money still owed shows as "Overdue" —
  computed live, never auto-applied — and only an explicit "Mark lapsed" click sets
  `MembershipSubscription.status` and `Member.status` to `LAPSED`; paying off a
  lapsed member's full balance, or renewing, brings both back to `ACTIVE`. Each
  `MembershipTierDefinition` carries an optional `defaultAnnualAmount` (set from
  Hierarchy) that prefills the enrollment amount — editable per member at
  enrollment or renewal, so a later tier price change never rewrites a past
  subscription's amount. Same access rule as Accounts: any logged-in role
  (`requireSession()`), since in practice a Treasurer, not just an Admin, runs this.
  `overdueDuesSummary()` (`src/app/(app)/dues/actions.ts`) — the same "overdue and
  still owing" computation as the Dues page's own per-row badge, recomputed from
  postings each time, never a stored flag — is also surfaced on the Dashboard as an
  "Overdue dues" card (count, total owed, top 5 by amount), so a Treasurer sees it the
  moment they log in instead of having to open Dues to notice. `/dues/export` streams
  every subscription (member, tier, status, period dates, annual amount, outstanding
  balance, overdue flag) to CSV — distinct from the ledger-based `/accounts/export`,
  since this is the per-member renewal schedule the AGM's membership report needs, not
  the books themselves. The page's own Subscriptions list only ever covered members
  *with* a `MembershipSubscription` row, which silently hid a real debt for a member
  who owes money on the ledger but has no subscription (e.g. a manually entered
  journal entry) — the Dashboard's aggregate total and the Member detail page's Dues
  card both already accounted for this money, but the Dues page itself didn't show
  *who* it was. A new "Owing, but not enrolled in dues" card closes that gap: every
  such member, by name and amount, computed from the same receivable-postings query
  the page already runs — never a stored flag.

- **Expenses** (`/expenses`) — a staff member's reimbursable expense claim, ERPNext's
  Expense Claim pattern (`.claude/skills/erp-patterns/SKILL.md`): a structured front
  door onto the ledger for "I paid for this, reimburse me," distinct from the raw
  double-entry form at `/accounts/entries/new`. Any logged-in role can submit a claim
  against an Expense account (`requireSession()`, same as Accounts/Dues) and withdraw
  their own while it's still `PENDING`. Approving/rejecting/marking paid is gated to
  `ADMIN`/`SUPER_ADMIN`/`TREASURER` — checked inside the server action itself, not
  inferred from which buttons the page renders — and a submitter can never approve or
  reject their own claim, even holding one of those roles (segregation of duties,
  enforced server-side). Approving doesn't touch the ledger yet; only "Mark paid"
  does, posting a balanced `JournalEntry` (`voucherType: EXPENSE`) that debits the
  claimed Expense account and credits whichever Cash/Bank account the Treasurer picks
  it was actually paid from — the same `db.$transaction` + `Posting.createMany`
  pattern as Dues' invoice/payment entries. `REJECTED` is terminal and posts nothing.
  `/expenses/export` streams every claim (submitter, account, amount, expense date,
  status, reviewer, review note, paid date) to CSV, same Route Handler pattern as the
  other exports — the Treasurer's expense register for the AGM's financial report. The
  Dashboard has a matching "Pending expense claims" card (count, total, top 5 by
  expense date) for claims still `PENDING` or `APPROVED` — the same "surface it where
  people already look, not just on the module's own page" reasoning as the Overdue
  dues/Overdue tasks cards.

- **Attendance** (`/attendance`, `/attendance/branches`, `/attendance/[meetingId]`) —
  geofenced meeting check-in, for activity monitoring only (explicitly **not** payroll).
  `Branch` (a venue: name, latitude/longitude, `radiusMeters`) and `Meeting` (tied to a
  branch) are set up by `ADMIN`/`SUPER_ADMIN` only (`requireAdmin()`); checking a member
  in is open to anyone logged in, since it's normally done from one shared device at the
  door, not each member's own login. `checkIn()` in
  `src/app/(app)/attendance/actions.ts` recomputes the distance server-side
  (`src/lib/geo.ts`, Haversine) from the raw coordinates the browser reports — the
  client never gets to assert "I'm in range" on its own. `AttendanceCheckIn` has a
  `@@unique([meetingId, memberId])` so the UI simply drops an already-checked-in member
  from the picker rather than erroring. Each meeting's detail page can export its
  check-ins to CSV (`/attendance/[meetingId]/export`: member, checked-in time, distance
  from venue) — an attendance register for AGM minutes or a quorum record, same Route
  Handler pattern as the other CSV exports.

- **Hierarchy** (`/hierarchy`) — every org's committee-role list (President, Vice
  President, Secretary, Treasurer, Committee Member, Board Advisor) and membership-tier
  list (Associate, Affiliate, Honorary) are **not** fixed enums — they're per-org rows
  (`RoleDefinition`, `MembershipTierDefinition` in `prisma/schema.prisma`) an
  `ADMIN`/`SUPER_ADMIN` can rename, reorder (`rank`), add to, or delete from this page
  (`requireAdmin()`, same rule as Presidency — verified directly as `COMMITTEE` too).
  `RoleDefinition.isPresident`/`isBoard` are the two boolean flags system logic actually
  keys off of (Presidency's "who's president" lookup, Our Team's featured-president card
  and Board of Advisors section) instead of a hardcoded role name — so a tenant can
  rename "President" to anything and those features keep working. Creating/renaming a
  role with `isPresident` checked unmarks it on every other role in that org — there must
  be exactly one. A role/tier in use (has `CommitteeRole`/`Member` rows pointing at it)
  can't be deleted — same pattern as Accounts guarding against deleting an account with
  postings. Every new org (via the seed script or `/platform`'s `createOrganization`)
  gets the same six default roles and three default tiers seeded by
  `seedHierarchyDefaults()` in `src/lib/hierarchy.ts` — a tenant can treat those as a
  demo to edit immediately (e.g. rename "Committee Member" to "New Member" or add a
  "Lifetime Member" tier), not as fixed system values.

Explicitly deprioritized: payment gateway integration (dues/expenses are recorded
manually in the ledger, dues payments included — Dues records them against the
ledger, it doesn't collect them). Still future work, not yet built: an actual
scheduled job to auto-flag lapsed members (today's `markLapsed()` is a Treasurer's
explicit click, by design — see Dues above — not a cron task, since there's no
background job runner in this app yet).

**Member self-service login** (`/member-login`, `/invite/[token]`, `/me`,
`/me/edit`) is built, and deliberately **not** a `UserRole` value or a row in
`User` — it's its own small, separate credential table (`MemberLogin`), its own
session cookie (`src/lib/member-auth.ts`, entirely distinct from
`src/lib/auth.ts`), and its own route group (`src/app/(member)/`). That was a
scope decision, not an oversight: every one of this app's ~30 staff routes
assumes "logged in" means "trusted committee/admin," checked with
`requireSession()` — introducing a new, lower-trust logged-in role under that
same system would have meant re-auditing every one of those routes to exclude
it, a much bigger and riskier change than the feature itself called for. Keeping
member login structurally separate (own cookie, own tables, own layout) means a
member's own session can never be mistaken for a staff one by any existing or
future staff route, with nothing to remember to add.

An `ADMIN`/`SUPER_ADMIN` generates a one-time `MemberInvite` link from a member's
profile (`/members/[id]`, same page, a "Self-service login" card — the
Generate/Remove buttons themselves are admin-only; the status badge is visible to
any staff viewer) and shares it manually — there's no email-sending in this app,
so the association shares it the way it already shares everything else (e.g.
WhatsApp). Accepting the link (valid 7 days, one-time use) lets the member set a
password and activates `MemberLogin`, keyed on a copy of their `Member.email`
taken at that moment (not a live reference — staff editing `Member.email` later
doesn't silently change what the member logs in with), globally unique for the
same reason `User.email` is (see Multi-tenancy above). Once logged in, a member
can see and edit **only** their own contact fields (phone/address/jobTitle/
photoUrl/bio — never their own name, email, tier, or status, which stay
staff-controlled) and see their own dues status and outstanding balance,
read-only (reuses `outstandingBalance()` from `src/app/(app)/dues/actions.ts` —
no payment collection here either, same as Dues). A member never sees the
directory, other members, the ledger, or any other module. An Admin can revoke
`MemberLogin` at any time from the same card (e.g. the member left).

CSV import of an existing member list (`/members/import`) is built: upload a CSV
with a `name` column required and `email`/`phone`/`address`/`jobTitle`/`tier`/
`status` optional (`src/lib/csv.ts` is a small dependency-free parser, not a new
npm package, since the format needed is narrow). It's row-tolerant by design, not
all-or-nothing: a row missing a name, or whose email already exists in the
directory or earlier in the same file, is skipped and reported, not thrown as an
error that aborts the whole file; an unmatched `tier` name falls back to the
lowest-rank tier and is reported as a warning (the row is still created). Same
access rule as adding one member by hand (`requireSession()`), verified directly
as `COMMITTEE` too.

The reverse direction, `/members/export`, is a Route Handler (not a server action —
Next's `next/navigation` `redirect()` isn't meant for that context, so its own session
check calls `getSession()`/`NextResponse.redirect()` directly instead of
`requireSession()`) that streams the directory back out as a CSV with the exact same
columns, so a round trip (export, edit in a spreadsheet, re-import) needs no reshaping.

The directory itself (`/members`) has a search box (name/email/job title substring,
case-insensitive) plus tier and status filters — a plain GET form with no client
component, read server-side from `searchParams`, matching this app's existing
server-component style rather than adding client-side state for it. Filtering narrows
only what's displayed; CSV export always exports the full directory, not the current
filter, so "export everything" stays unambiguous. Same "Print / Save as PDF" button as
Our Team, Presidency, and the Accounts reports — printing a filtered view prints only
the members currently shown, for circulating a subset (e.g. one tier) at an AGM.

## QR Codes

Five single-record detail pages — a Member profile, an Event, a Group, a Project, and
an Attendance meeting — carry a "Scan for quick access" QR code (`src/components/qr-card.tsx`,
an async Server Component; `src/lib/qr.ts` generates the PNG data URL and derives the
app's own origin from the current request's `Host` header via `next/headers`, rather
than a fixed env var, so the encoded URL is always correct wherever the app is actually
deployed). QR codes point only at single-record pages, deliberately never at a list or
report page — "scan to pull up this one record," not an ambiguous "which row."

Every QR code encodes a link through a public, unauthenticated tracking route —
`/qr/[kind]/[id]` (`src/app/qr/[kind]/[id]/route.ts`, outside the `(app)` route group,
same "no staff session required" placement as `/login` and `/invite/[token]`) — that
looks up the target, logs a `QrScan` row (kind, target id, a denormalized label
snapshotted at scan time, and the scanner's `User` id if there's a session — `null` for
an anonymous or not-yet-logged-in scan), then redirects to the real page. This widens
nothing: the real page is exactly as `requireSession()`/org-scoped-protected as it
always was, and the `organizationId` logged on the `QrScan` row is looked up from the
**target itself**, never trusted from a caller or a session (there may be none yet) —
the same "never trust a client-supplied org" discipline as every cross-reference check
in the Multi-tenancy section. An unrecognized kind or a target that no longer exists
redirects to `/dashboard` without disclosing why.

There is no email or push notification channel anywhere in this app (see Staff
Accounts above — "never emailed, since this app has no email-sending"), so "notify the
community, the President, and the Secretary" whenever a QR code is scanned or a link is
opened is served by a Dashboard "Recent QR activity" card, visible to **any** logged-in
role exactly like the rest of the Dashboard — not a per-recipient inbox keyed to
whoever happens to currently hold those roles. This was verified directly: an
anonymous (not-logged-in) scan and an authenticated scan were both logged correctly
(the anonymous one as `scannedByUserId: null`, shown as "not logged in"), and a
`COMMITTEE`-role login who did neither scan still saw both entries on their own
Dashboard, confirming the activity is org-wide visible, not scanner-only. A scan
against a nonexistent id, and against an unrecognized `kind`, were both confirmed to
redirect safely to `/dashboard` with no `QrScan` row created — no error page, no
information disclosed about why.

Each QR card also has a "Share link" button (`src/components/share-link-button.tsx`,
a client component, `print:hidden`): it opens the device's own share sheet via
`navigator.share` where one exists (a phone — WhatsApp, email, and so on, which is how
this association already passes links around) and copies the link to the clipboard
everywhere else. It hands out the same tracking link with `?via=link`, which the route
records as `QrScan.via = LINK` (the bare link the QR image encodes is `SCAN`, as is any
other or malformed `via` value), so the Dashboard feed reads "QR scanned" or "shared
link opened". `via` is self-reported by the URL: it describes how a link was handed
out, not a verified fact about the device that opened it. The route clears the whole
query string before redirecting, so nothing a caller appends carries over onto the
real page. A shared link grants nothing by itself — whoever opens it still has to log
in as staff to see the record, and the card says so. Verified in a real browser: the
clipboard fallback, the share-sheet path (with `navigator.share` stubbed), the button
absent and the QR present under print media, and `LINK`/`SCAN`/malformed-`via` rows
each recorded as expected.

Adding a QR code to another single-record page is four edits, all keyed on
`QrTargetKind`: the enum value in `prisma/schema.prisma` (plus an
`ALTER TYPE ... ADD VALUE` migration), an entry in `DESTINATIONS` in the tracking
route, the `kind` union and `KIND_LABEL` in `qr-card.tsx`, and `QR_PATH`/`QR_NOUN` on
the Dashboard — Project was added this way after the original four. Only add one for
a page that is `requireSession()`-readable: `/presidency/[termId]` was deliberately
skipped because it is an admin-only edit form, so most people scanning it would get a
404.

## Known gotchas (this sandbox specifically)

- `prisma migrate dev` doesn't work non-interactively here. Use
  `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`
  to generate migration SQL, apply with `psql` (or `prisma db push` for quick local
  iteration), then `prisma migrate resolve --applied <name>`.
- Postgres does not restart with the container. If a Playwright run times out or
  `curl localhost:3000` returns nothing, check `pg_isready -h localhost` first, and
  bring it back with `pg_ctlcluster 16 main start` before restarting `npm run dev` —
  the data directory survives the restart, only the processes don't.
- Server actions invoked directly from a client component (not via a `<form>`, e.g.
  `StatusSelect`/`AssigneeSelect`) need `startTransition` — see
  `src/components/status-select.tsx` for the pattern.

## Look (set 25 Dec 2026: matching the group's ERP)

SLAPS wears the look of GemLog OS (`Baza-web/BazaWeb`): warm paper, a dark menu, gold, Montserrat for text and
Cormorant Garamond for titles (`h1`, `h2` in `src/app/globals.css`). `slate` in `tailwind.config.ts` is a warm grey
on purpose. The side menu and the phone menu share one list, `navFor()` in `src/components/nav.ts`. Dates go through
`src/lib/dates.ts`, so they never read as American ones. After a change of look, save the preview in BazaWeb again
(`scripts/previews/README.md` there).
