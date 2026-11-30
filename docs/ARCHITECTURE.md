# Architecture

## Overview

A **modular monolith** on Next.js (App Router). One deployable Node.js process behind Nginx, one
PostgreSQL database.

```
Internet ─► Nginx (TLS, rate limits, body size) ─► Next.js (127.0.0.1:3000) ─► PostgreSQL
                                                    │
WordPress (www.…) ── HMAC webhooks / SSO token API ─┘
```

| Layer | Technology |
|---|---|
| UI | React 19 + Next.js 16 App Router, TypeScript, Tailwind CSS 4, shadcn/ui components (Radix primitives) written into `src/components/ui`, lucide icons, Vazirmatn font (self‑hosted) |
| Forms | React Hook Form + Zod (schemas shared between client and server) |
| API | Next.js Route Handlers under `src/app/api/**` |
| Business logic | Service layer `src/server/services/*` + pure finance core `src/server/finance/*` |
| Data | PostgreSQL 16 + Prisma 7 (`@prisma/adapter-pg`) |
| Tests | Vitest (unit + integration against a real PostgreSQL test DB), Playwright (responsive smoke) |

## Folder structure

```
src/
  app/
    (public)/login, invite/[token], offline        public pages
    buildings/                                      building list / create
    b/[buildingId]/…                                building‑scoped pages (dashboard, statement, charges, …)
    admin/                                          platform admin (workspaces, webhook log, tickets)
    api/
      auth/…                                        login, logout, SSO callback, invitations
      buildings/[buildingId]/…                      building‑scoped REST endpoints
      integrations/wordpress/{webhook,sso/token}    WordPress server‑to‑server endpoints
      admin/…                                       platform admin endpoints
    manifest.ts, layout.tsx, globals.css
  components/
    ui/          shadcn/ui primitives (button, dialog, input, select, table, tabs, …)
    layout/      app shell: sidebar, topbar, building switcher, notifications bell
    shared/      money input, Jalali date picker, data table, page header, empty state, confirm dialog, charts
  features/<module>/   client components + Zod schemas per module (units, charges, payments, …)
  server/
    db.ts                Prisma client singleton
    auth/                password hashing (scrypt), sessions, current user
    http/                route wrapper (auth, CSRF origin check, Zod, error mapping), errors
    context.ts           building context: membership + role + subscription access
    permissions.ts       role → permission matrix
    finance/             PURE functions: money, charge calculator, allocation, penalties, ledger helpers
    services/            business operations (one file per module), always in transactions
    integrations/wordpress/  HMAC, webhook processing, SSO tokens, subscription sync client
    storage/             private file storage + MIME sniffing
    sms/                 SMS provider interface (dev logger driver)
    audit.ts, notify.ts, rate-limit.ts
  lib/                   isomorphic helpers: jalali, number/currency formatting, Persian words, labels (fa)
  generated/prisma/      generated Prisma client (git‑ignored)
prisma/  schema.prisma, migrations/, seed.ts
wordpress-bridge/        WordPress plugin (PHP)
deploy/                  nginx & systemd examples
tests/   unit/, integration/, e2e/
docs/
```

## Request flow

1. **Page (Server Component)** `src/app/b/[buildingId]/expenses/page.tsx` calls
   `getBuildingContext(buildingId)` (session → membership → role → subscription) and then a service
   (`expenseService.list(ctx, filters)`). Search/filter state lives in the URL query string.
2. **Mutation**: client form (RHF + Zod) → `fetch('/api/buildings/{id}/expenses', {method:'POST'})`.
3. **Route handler** is wrapped by `apiRoute({ permission: 'expense.write' }, handler)`, which:
   * rejects cross‑origin mutating requests (Origin/Sec‑Fetch‑Site check ⇒ CSRF protection; cookies are
     `SameSite=Lax`),
   * resolves session + building context (404 if not a member — no existence leak),
   * enforces the permission and, for writes, the subscription write policy,
   * parses the body with the shared Zod schema,
   * maps `AppError`s to `{ error: { code, message } }` with Persian messages and proper status codes.
4. **Service** runs inside `prisma.$transaction`, uses pure finance functions, posts ledger entries,
   writes audit logs and notifications.
5. Client calls `router.refresh()`; the server component re‑renders with fresh data.

## Financial core

* `money.ts` — `bigint` helpers: parse/format, Rial↔Toman, safe sum, percent in basis points.
* `charge-calculator.ts` — all division methods; integer arithmetic with largest‑remainder rounding so
  shares sum exactly to the total; independent of UI and DB.
* `allocation.ts` — FIFO settlement of credits against debits (targeted payments first) for the
  "debt settlement" tab and penalty computation.
* `penalties.ts` — overdue computation from allocation output.
* `ledger.ts` (service side) — posting and reversing entries; enforces lock date; computes balances with
  SQL `SUM`.

Integrity rules: amounts validated `> 0`; DB CHECK constraints; append‑only ledger (trigger); edits by
reversal; lock date (`buildings.locked_until`); every change audited; balance reconciliation tested.

## Authentication

* **WordPress SSO** (primary for subscribers): see `docs/deployment/WORDPRESS_INTEGRATION.md`.
* **Local login** (invited members): mobile or email + password (scrypt, per‑user salt, timing‑safe).
* **Sessions**: 32‑byte random token in cookie `bf_session` (`HttpOnly`, `Secure` in production,
  `SameSite=Lax`, `Path=/`), SHA‑256 hash stored in `sessions`; 30‑day sliding expiry; logout deletes the row.
* Rate limiting (in‑process token bucket, plus Nginx `limit_req`) on login, SSO, invitations, webhooks.

## Authorization

Permissions are checked on the server only (`src/server/permissions.ts`); the UI merely hides what the
API would reject.

| Permission | ADMIN | ACCOUNTANT | BOARD_MEMBER | OWNER / TENANT / RESIDENT |
|---|---|---|---|---|
| building.manage (settings, members, invitations) | ✓ | | | |
| units.write | ✓ | ✓ | | |
| units.read (all units) | ✓ | ✓ | ✓ | own unit |
| finance.write (charges, payments, expenses, incomes, funds, transfers) | ✓ | ✓ | | |
| finance.read (all) | ✓ | ✓ | ✓ | own unit statement; expenses if building allows |
| payment.notice (submit payment notice) | | | | ✓ (own unit) |
| reports.read | ✓ | ✓ | ✓ | |
| announcements.write, documents.write, reminders, contacts | ✓ | ✓ (reminders, contacts) | ✓ (reminders, contacts) | read announcements/documents |
| reservations.request / review | ✓ review | | | ✓ request |
| tickets | ✓ | ✓ | | |

Tenant isolation: all queries are built from `ctx.buildingId`; resident queries additionally filter by
`ctx.unitIds`. Integration tests attempt cross‑building access with valid sessions and assert 404.

## Subscription access policy

`src/server/subscription-policy.ts` computes `{ canRead, canWrite, reason }`:

| State | Access |
|---|---|
| ACTIVE / TRIAL and `expires_at` in the future (or null) | read + write |
| CANCELLED with `expires_at` in the future | read + write until expiry |
| EXPIRED, CANCELLED after expiry, ACTIVE past expiry | **read‑only** |
| SUSPENDED (on hold / refunded) | **read‑only** |
| no subscription | read‑only |

Data is never deleted because of subscription state. Plan features (`src/lib/plans.ts`) gate premium
modules (documents, polls, common areas, attachments, history); WordPress plan IDs are mapped to plan
codes via `WP_PLAN_MAP`.

## Files

Stored outside the web root in `STORAGE_DIR/<buildingId>/<random>.<ext>`; type detected from magic bytes
(PDF, PNG, JPEG, WEBP, DOCX/XLSX zip) and checked against an allow‑list; max size `MAX_UPLOAD_MB`
(default 10). Served only through `/api/buildings/{id}/files/{fileId}` after a membership check with
`Cache-Control: private, no-store` and `Content-Disposition` with a sanitized name. Never cached by the
service worker.

## PWA

`app/manifest.ts` (scope `/`, start URL `/buildings`, standalone, RTL, `fa`), icons (192/512/maskable,
Apple touch icon), `public/sw.js`:
* caches only public, versioned assets (`/_next/static/*`, fonts, icons) — cache‑first;
* navigations are network‑only with an offline fallback page (no HTML of private pages is cached);
* `/api/*` and non‑GET requests are never intercepted ⇒ no offline financial submissions;
* update flow: new SW waits → UI toast "نسخه جدید" → `SKIP_WAITING` → reload.

The PWA is bound to the application origin (its own subdomain) and does not interact with the
WordPress site's service workers.

## Localization

All UI strings are Persian; `<html lang="fa" dir="rtl">`. Strings live next to components; shared labels
(enums, errors) in `src/lib/labels.ts` so another locale can be added. Numbers are rendered with Persian
digits via `Intl.NumberFormat('fa-IR')`; inputs accept both Persian/Arabic and Latin digits
(normalized before validation). Dates are Jalali (jalaali‑js) in the UI and ISO in the API.

## Configuration

All environment‑specific values come from env vars (`.env.example`). No domain is hard‑coded.
Secrets are never exposed through `NEXT_PUBLIC_*`.

## Design system

The visual system follows the «شارژبان» WordPress theme (forest green `#163b35`, lime `#d8f36a`,
background `#f7f8f5`, Vazirmatn, pill buttons, rounded cards) so the website and the app read as one
product. It is implemented with **CSS design tokens** (`src/app/globals.css`: colors, radii,
shadows, sidebar, chart palette) for light and dark themes, using the screenshots' structure (right
sidebar with grouped navigation, pill active state, KPI cards, card‑based lists, FAB). Re‑skinning to
the reference palette only requires editing the token block.
