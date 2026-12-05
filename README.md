# SLAPS

A membership & operations management system for **SLAAPS** — the Sri Lanka
Association of Administrative & Professional Secretaries.

## Modules

- **Members** — directory, membership tier, status.
- **Our Team** — current Executive Committee & Board of Advisors, President featured.
- **Groups** — organize members into working groups.
- **Projects & Tasks** — plan work, assign it to members, track status.
- **Events** — AGM/Members' Day/CSR events, with projects and tasks organized under them.
- **Accounts** — full double-entry ledger: chart of accounts, journal entries, trial balance.

Out of scope for now: public website content and payment gateway integration (dues
and other transactions are recorded manually in the ledger).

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
cp .env.example .env          # set AUTH_SECRET
docker compose up -d --build
```

The `app` container runs `prisma migrate deploy` on startup before starting the server.

## Status

**Phase 0** — all modules above are in place with working CRUD and a real ledger.
Not yet built: member self-service login, Excel import of the existing member list,
and automated dues renewal (see `CLAUDE.md` and `.claude/skills/` for the design).
