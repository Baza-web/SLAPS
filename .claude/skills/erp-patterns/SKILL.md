---
name: erp-patterns
description: Recurring-billing and general-ledger patterns borrowed from ERPNext (github.com/frappe/erpnext) for SLAPS's membership dues and accounting modules. Activate when building dues renewal/invoicing automation, bank reconciliation, or journal entry categorization.
metadata:
  author: claudekit
  version: "1.0.0"
  source: "https://github.com/frappe/erpnext — studied for its Subscription and Journal Entry doctypes. GPLv3-licensed: this skill records the *ideas*, not copied code. SLAPS does not depend on, embed, or vendor any ERPNext/Frappe code."
---

# ERP patterns (from ERPNext)

## What's actually usable here, and what isn't

ERPNext used to ship a **Non Profit module** (Donor, Membership, Volunteer, Grant
Application doctypes) that would have been a near-exact match for SLAAPS. As of this
clone, it's been removed from the core `frappe/erpnext` repo — only leftover migration
patches referencing it remain (`v13_0/rename_membership_settings_to_non_profit_settings.py`).
So there's no NGO-specific module to borrow field-by-field anymore. What's still there,
and genuinely useful, is the generic **Accounts** module's billing and GL design.

## 1. Recurring dues via a Subscription pattern

ERPNext's `Subscription` doctype (`erpnext/accounts/doctype/subscription/`) models a
recurring bill as its own entity, separate from any one invoice: start/end date,
current billing period (start/end), next billing period, days-until-due, and whether
to keep invoicing if the previous invoice is still unpaid. An invoice gets generated
*from* the subscription at each period boundary — the subscription is the schedule,
invoices are what it produces.

Apply this directly to SLAAPS's annual dues instead of hand-rolling renewal logic:

```prisma
model MembershipSubscription {
  id                 String   @id @default(cuid())
  memberId           String
  member             Member   @relation(fields: [memberId], references: [id])
  tier               MembershipTier
  annualAmount       Decimal  @db.Decimal(10, 2)
  currentPeriodStart DateTime
  currentPeriodEnd   DateTime
  status             SubscriptionStatus   // ACTIVE, LAPSED, CANCELLED
  cancelAtPeriodEnd  Boolean  @default(false)
  daysUntilDue       Int      @default(30) // grace period before LAPSED
}
```

A scheduled job (cron, run once a day) finds subscriptions whose `currentPeriodEnd` has
passed, creates the next year's `JournalEntry` (per the `accounting` skill — debit
Receivable, credit Income:Dues), advances the period, and flips status to `LAPSED` if
the previous period's receivable is still unpaid past `daysUntilDue`. This replaces
"someone remembers to invoice everyone every January" with a mechanical, auditable
process — and it's the real answer to Phase 1's "renewal workflow" item.

## 2. Journal Entry shape — validates the `accounting` skill's design

ERPNext's `Journal Entry` doctype confirms the same invariant our `accounting` skill
already specifies: a child table of account lines, `total_debit`, `total_credit`, and
a `difference` field that must be zero before the entry can post. Same double-entry
guarantee as beancount, just modeled with separate debit/credit columns instead of one
signed amount — cosmetically different, not a different model. No change needed to the
`Posting.amount` (signed) design already written up there; this is corroboration, not a
reason to switch representations.

One field worth adding that beancount's plain-text model doesn't surface as clearly:
**`clearance_date`** — the date a payment actually clears the bank, separate from the
date it was recorded. Worth a nullable `clearedAt` on `Posting` (or on a `Payment`
wrapper) once bank reconciliation matters — a cheque recorded today might clear next
week, and the Treasurer's bank reconciliation report needs that gap visible.

## 3. Entry categorization (`voucher_type`)

ERPNext tags every ledger entry with a type (Journal Entry, Payment Entry, Sales
Invoice, ...) for filtering and reporting. Add an equivalent enum to
`JournalEntry` — `DUES_INVOICE | DUES_PAYMENT | EXPENSE | ADJUSTMENT | OPENING_BALANCE`
— so the Treasurer's report can group by type without parsing descriptions.
