---
name: accounting
description: Double-entry bookkeeping conventions for SLAPS's financial module (dues, income, expenditure), adapted from beancount (github.com/beancount/beancount). Activate for any work on the ledger, chart of accounts, dues invoicing/payment, journal entries, or Treasurer's reports.
metadata:
  author: claudekit
  version: "1.0.0"
  source: "https://github.com/beancount/beancount — studied for its account model and transaction grammar, not run as a dependency. SLAPS implements the same model natively in Prisma/TypeScript so it stays queryable from the Next.js app."
---

# Accounting

SLAPS's financial module is a real double-entry ledger, not a status flag on a
`Payment` row. This is the standard non-profit-audit-grade model, borrowed from
beancount's account/transaction design.

## Why not just a `Payment.status` field

A boolean/enum "paid or not" field can't answer "what's our cash position," can't
produce a balance sheet for the AGM, and silently drifts from reality the first time
someone records a part-payment, a refund, or an expense that isn't dues-related. A real
ledger can — and it's barely more code once the `Account`/`JournalEntry`/`Posting`
tables exist.

## The model

Five root account types, same as beancount:

- **Asset** — Bank, Cash, Member Receivables (money owed *to* SLAAPS)
- **Liability** — rare for SLAAPS, but models e.g. deposits held for an event
- **Equity** — accumulated fund balance / opening balances
- **Income** — Dues, Entrance Fees, Donations, Event Income
- **Expense** — AGM costs, CSR project spend, admin/office costs, bank charges

Accounts are hierarchical strings, beancount-style: `Assets:Bank:Checking`,
`Income:Dues:2026`, `Expenses:Events:AGM`. This namespacing is what makes the
Treasurer's report filterable by year/category without new schema.

A **JournalEntry** is one dated, described transaction containing 2+ **Postings**.
Each posting is one signed amount against one account. **The postings in an entry must
sum to exactly zero** — that's the whole double-entry guarantee, and it should be a
database-level or service-level invariant, never trusted to the UI alone.

Sign convention (matches beancount internally): Asset and Expense accounts are
debit-normal — a positive posting *increases* them. Liability, Equity, and Income
accounts are credit-normal — a positive posting *decreases* them (so crediting Income
is a negative posting in storage, displayed as a positive credit in reports). Get this
right once in the posting-creation helper and every report (trial balance, P&L, balance
sheet) falls out of a simple `SUM(amount) GROUP BY account`.

## Example: a year's dues, invoiced then paid

```
JournalEntry  2026-01-15  "FY2026 dues — Jane Silva"
  Assets:Receivable:Members     +2000.00   ; she now owes this
  Income:Dues:2026               -2000.00   ; recognized as income when invoiced

JournalEntry  2026-02-03  "Dues payment — Jane Silva"
  Assets:Bank:Checking           +2000.00   ; cash in
  Assets:Receivable:Members      -2000.00   ; the receivable is cleared
```

"Outstanding dues for member X" is then just: sum of postings against
`Assets:Receivable:Members` filtered to that member, not a status enum that can go
stale.

## Prisma shape to implement in Phase 2

```prisma
enum AccountType { ASSET LIABILITY EQUITY INCOME EXPENSE }

model Account {
  id       String      @id @default(cuid())
  code     String      @unique   // "Assets:Bank:Checking"
  name     String
  type     AccountType
  postings Posting[]
}

model JournalEntry {
  id          String    @id @default(cuid())
  date        DateTime
  description String
  memberId    String?   // link dues entries back to a Member
  member      Member?   @relation(fields: [memberId], references: [id])
  postings    Posting[]
  createdAt   DateTime  @default(now())
}

model Posting {
  id      String       @id @default(cuid())
  entryId String
  entry   JournalEntry @relation(fields: [entryId], references: [id], onDelete: Cascade)
  accountId String
  account Account      @relation(fields: [accountId], references: [id])
  amount  Decimal      @db.Decimal(10, 2)   // signed; see sign convention above
}
```

Enforce "postings sum to zero per entry" in the server action that creates a
`JournalEntry` (wrap entry + postings in one `db.$transaction`, reject if the sum isn't
zero) — don't rely on the UI to add up correctly.

## The existing `Payment` model (from Phase 0)

Phase 0 shipped a simple `Payment` table (`memberId`, `periodYear`, `status`). Once the
ledger lands in Phase 2, either:

1. Replace it outright — "dues paid for 2026" becomes a ledger query, or
2. Keep it as a thin, derived read-model for the member-facing dues list, rewritten
   from the ledger on every entry (cheaper to query for a simple list view) — but never
   let it be the *source of truth* once postings exist.

Prefer (1) unless the dashboard's query performance actually requires (2) — don't add
a denormalized cache before measuring that it's needed.

## Optional: plain-text export for the Treasurer/auditor

Beancount's biggest real advantage isn't the data model (which we're replicating
natively) — it's that the books live in a plain, diffable, git-friendly text format
that no single vendor controls. Consider a periodic export: a server action that
dumps all `Account`/`JournalEntry`/`Posting` rows as a `.beancount`-syntax text file
(`open`, `balance`, and `*` transaction directives). That gives the Treasurer a
portable copy of the books they can hand to an external auditor, diff year-over-year
in git, or even load into `fava` (beancount's web UI) for a second opinion — without
making beancount itself a runtime dependency of the Next.js app.
