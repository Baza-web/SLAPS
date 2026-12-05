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

## Modules (current scope)

Phase 0 was redefined from "scaffold only" to a working MVP across all of these — see
git history if you need the original, scaffold-only version:

- **Members** (`/members`) — directory CRUD.
- **Our Team** (`/team`, `/team/manage`) — current AGM term's Executive Committee and
  Board of Advisors, President featured; term/role management.
- **Groups** (`/groups`) — organize members into working groups/sub-committees.
- **Projects & Tasks** (`/projects`, `/tasks`) — projects with tasks, assignment to a
  member, status/priority. A task can belong to a project, an event, or neither.
- **Events** (`/events`) — AGM/Members' Day/CSR event records, with projects and
  tasks organized under them.
- **Accounts** (`/accounts`, `/accounts/entries`) — full double-entry ledger: chart of
  accounts, balanced journal entries, trial balance. See
  `.claude/skills/accounting/SKILL.md` for the model and
  `.claude/skills/erp-patterns/SKILL.md` for ERPNext-derived refinements
  (`MembershipSubscription` for renewal automation, `clearedAt` for bank
  reconciliation) not yet implemented.

Explicitly deprioritized: payment gateway integration (dues/expenses are recorded
manually in the ledger). Still future work, not yet built: member self-service login,
CSV/Excel import of the existing member list, automated dues renewal via a
`MembershipSubscription` schedule.

## Known gotchas (this sandbox specifically)

- `prisma migrate dev` doesn't work non-interactively here. Use
  `prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script`
  to generate migration SQL, apply with `psql` (or `prisma db push` for quick local
  iteration), then `prisma migrate resolve --applied <name>`.
- Server actions invoked directly from a client component (not via a `<form>`, e.g.
  `StatusSelect`/`AssigneeSelect`) need `startTransition` — see
  `src/components/status-select.tsx` for the pattern.
