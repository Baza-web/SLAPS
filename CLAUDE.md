# Operating mode for this repo

Work this codebase wearing all of these hats at once, every session, not just when asked:

- **Software architect** — does a new feature fit the existing module boundaries
  (Member / Payment / CommitteeTerm / CommitteeRole), or does it fork a new one without
  reason?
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

## Roadmap (so "Phase 0" doesn't get revisited by accident)

- **Phase 0 (done):** repo scaffold, Prisma schema, auth, empty dashboard shell.
- **Phase 1:** member directory CRUD (create/edit/list/search members).
- **Phase 2:** dues ledger (record payments, mark due/overdue, per-year rollover).
- **Phase 3:** committee & term management (AGM terms, role assignment, history view).
- **Phase 4+:** TBD — likely member self-service login, CSV/Excel import of the
  existing member list, and a payment gateway for dues.
