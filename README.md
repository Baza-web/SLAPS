# SLAPS

A membership & operations management system for **SLAAPS** — the Sri Lanka
Association of Administrative & Professional Secretaries.

## Scope

- **Member directory** — membership tier, status (active/lapsed/pending), contact details.
- **Dues ledger** — per-year subscription payments per member, outstanding/paid/overdue.
- **Committee & Board tracking** — Executive Committee roles and Board of Advisors per
  AGM term, with history across terms.
- **Admin dashboard** — role-based access (Admin / Treasurer / Committee).

Out of scope for now: public website content, event ticketing, and online payment
gateway integration (dues are recorded manually first; a gateway can be added later).

## Tech stack

Next.js (App Router) + TypeScript, PostgreSQL via Prisma, server actions instead of a
separate API layer, Tailwind CSS. Runs anywhere Docker runs.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL and AUTH_SECRET at least
npx prisma migrate dev
npm run prisma:seed           # creates the first Admin account
npm run dev
```

## Deploying

```bash
cp .env.example .env          # set AUTH_SECRET
docker compose up -d --build
```

The `app` container runs `prisma migrate deploy` on startup before starting the server.

## Status

**Phase 0** — repo scaffold, data model, and auth are in place. No member-facing
features yet; that starts with Phase 1 (member directory CRUD).
