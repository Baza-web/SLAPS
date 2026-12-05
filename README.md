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
- [ ] `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` are set to the real first Admin's
      credentials, or the default admin's password is changed immediately after first
      login (there's no self-service password change yet — update it directly via the
      database, or ask an engineer to reseed with new env vars).
- [ ] The `slaps-db` Docker volume (or wherever `DATABASE_URL` points) is covered by a
      backup — this is the association's financial ledger.
- [ ] The host serves the app over HTTPS (a reverse proxy in front of the container is
      fine) — session cookies are marked `secure` in production and will not be sent
      over plain HTTP.

## Status

**Phase 0** — all modules above are in place with working CRUD and a real ledger.
Not yet built: member self-service login, Excel import of the existing member list,
and automated dues renewal (see `CLAUDE.md` and `.claude/skills/` for the design).
