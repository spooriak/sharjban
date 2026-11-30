# Implementation Plan

## Reference availability (Phase 0 findings)

| Reference | Status |
|---|---|
| Screenshots (40) | Reviewed in full → `SCREENSHOT_INVENTORY.md`, `USER_FLOWS.md`. |
| Design reference `sightline-dashboard.framer.website` | **Not reachable** from the build environment (DNS blocked by network policy). Visual tokens are centralized for later alignment. |
| Functional reference `sharjbook.com` | **Not reachable** (same reason). The screenshots are themselves from Sharjbook's admin panel, so functional coverage is driven by them. |
| WordPress site | **No access** (no URL/credentials provided). Integration implemented against a documented contract with a bridge plugin that auto‑detects WooCommerce Subscriptions / Paid Memberships Pro and exposes a generic hook. |

## Assumptions (non‑critical, documented and implemented)

1. **Money unit**: stored in Rial; display Rial or Toman per building (default Rial, as in screenshots).
2. **Owner vs resident split (تفکیک)**: each charge/payment carries a payer type (resident/owner); a unit
   has one account, balances can be broken down by payer type.
3. **Division method cut‑off option** in screenshot 11 is assumed to be *Equal (مساوی)*. *Per unit (هر واحد)*
   = fixed amount for each selected unit.
4. **Payments are allocated FIFO** to charges (targeted charge first) — derived, never stored, so edits
   cannot desynchronize allocations.
5. **Edits/deletes of financial documents** are allowed for ADMIN/ACCOUNTANT (as in screenshots) but are
   implemented as reversal + re‑posting with full history; nothing is physically deleted. A lock date
   protects closed periods.
6. **Late penalties** are computed on demand ("calculate penalties") and posted as a reviewable group debt;
   no silent automatic postings. **Good‑payer discounts** are unit adjustments (credit).
7. **Support chat** (screen 03) is replaced by tickets; the members chat icon is deferred.
8. **SMS** (invitations, announcement SMS, reply by SMS): provider‑agnostic interface; the shipped driver
   logs messages (no real SMS) until a provider (e.g. Kavenegar) and credentials are chosen. Invitation links
   are always shown to the admin for manual sharing, so the flow works without SMS.
9. **PDF export** uses dedicated print layouts + the browser's "Save as PDF" (reliable Persian shaping);
   Excel export produces real `.xlsx` files.
10. **Subscription is per workspace** (one customer account may own several buildings); residents never
    need a subscription.
11. **Refund** event ⇒ `payment_status = REFUNDED`, `status = SUSPENDED` (read‑only).

## Phases

| Phase | Content | Exit criteria |
|---|---|---|
| 0 | Analysis & docs | 5 docs written |
| 1 | Foundation: Next.js, Tailwind tokens, UI kit, Vazirmatn, RTL shell, Jalali utils & date picker, Prisma schema + migration + triggers, auth (sessions, login, logout), building context, permissions | typecheck + build pass; login works |
| 2 | Core modules (screens priority): buildings & switcher, units (+contacts, occupancy, vehicles, opening balance), charges & debts, receipts (+notice workflow, Excel import/export), expenses (+register as debt), incomes, funds & transfers, statement, dashboard, settings (blocks, funds, categories, recurring charges, building settings, members, invitations), notifications, announcements (+polls), documents, reminders, contacts, reports, tickets, common areas | each module: list, create, edit, search/filter, actions, API, permission checks |
| 3 | Financial logic & tests: calculator, allocation, penalties, ledger postings/reversals, reconciliation | unit + integration tests green |
| 4 | WordPress: webhook (HMAC, timestamp, idempotency, ordering), subscription sync, SSO tokens, access policy, bridge plugin, admin event log | integration tests green; PHP lint passes |
| 5 | PWA & responsive: manifest, icons, SW, update toast, mobile drawer, table→card layouts | Playwright screenshots at 375/768/1280/1440 |
| 6 | Finalization: typecheck, lint, production build, all tests, docs (README, API, deployment, Nginx, SSL, WordPress) | all green |

## Explicitly out of scope for v1

Real‑time chat; SMS delivery (until provider selected); online payment gateway for building charges;
native mobile apps; offline data entry.

## Status (end of implementation)

| Phase | Result |
|---|---|
| 0 | Done — 5 analysis documents. |
| 1 | Done — Next.js 16, Tailwind 4 tokens (light/dark), Radix-based UI kit, Vazirmatn, RTL shell, Jalali date picker/calendar, Prisma schema + migrations (CHECK constraints, append-only trigger), sessions/auth. |
| 2 | Done — all screenshot modules (see SCREENSHOT_INVENTORY scope column), with list/search/filters/forms/actions/API/permission checks. |
| 3 | Done — finance core + services; 31 unit tests, 11 finance integration tests (reconciliation, reversals, idempotent recurring charges, penalties, lock date, trigger). |
| 4 | Done (pending connection to the real WordPress site) — webhook, SSO, pull-sync, access policy, bridge plugin (PHP-linted, HMAC cross-checked PHP↔Node); 9 integration tests. |
| 5 | Done — manifest, icons (incl. maskable/Apple), SW with strict no-private-cache policy and update prompt, responsive layouts (drawer nav, card lists on mobile, collapsible filters). |
| 6 | Done — typecheck, lint (0 errors), production build, 61 automated unit+integration tests, e2e responsive run (102 page renders, 0 errors/overflow) and 3 browser UI flows (create charge, approve notice, resident notice). |
