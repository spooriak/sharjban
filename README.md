# شارژبان — Building Financial Management (Persian PWA)

Production-oriented, Persian (RTL, Jalali) building financial management application: units, group
charges with configurable division methods, receipts and payment notices, expenses, incomes, funds and
transfers, unit statements, reports, announcements, documents, reminders, roles & multi-building
access, WordPress subscription integration with SSO, and an installable PWA.

* Stack: Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui (Radix) ·
  PostgreSQL 16 · Prisma 7 · React Hook Form + Zod · Vitest · Playwright.
* Docs: [`docs/`](docs) — screenshot inventory, user flows, data model, architecture, implementation plan,
  [API](docs/API.md), [deployment](docs/deployment/DEPLOYMENT.md), [Nginx](docs/deployment/NGINX.md),
  [SSL](docs/deployment/SSL.md), [WordPress integration](docs/deployment/WORDPRESS_INTEGRATION.md).
* WordPress plugin: [`wordpress-bridge/wordpress-bridge`](wordpress-bridge/wordpress-bridge).

## Quick start with Docker (no programming)

Windows: double-click `start.bat` · Mac/Linux: `./start.sh` → http://localhost:3000 (asks for an owner
mobile + password on first run; loads a demo building). Move to a server with HTTPS:
`backup.*` → copy the folder → `sudo bash server-setup.sh` → `./restore.sh`.
Persian step-by-step guide: [`docs/deployment/DOCKER-FA.md`](docs/deployment/DOCKER-FA.md).

## Local development

Requirements: Node.js 22, PostgreSQL 16.

```bash
cp .env.example .env
```

Edit `.env`: set `DATABASE_URL`, `APP_URL=http://localhost:3000`, `STORAGE_DIR=./storage`, and any 32+ char
values for the three `WORDPRESS_*_SECRET` variables.

```bash
npm install
```

```bash
npx prisma migrate dev && npm run db:seed
```

```bash
npm run dev
```

Releases: `CHANGELOG.md` (generated from `src/lib/changelog.ts` — bump `package.json` "version", add an
entry, run `npm run changelog`; a unit test keeps them in sync). The version is shown at the bottom of the
sidebar and at `/changelog`. Docker updates: `update.bat` / `./update.sh` (see `docs/deployment/UPDATE-FA.md`).

Open http://localhost:3000. Seeded accounts (password `Demo@12345`, development only):

| Role | Mobile |
|---|---|
| Building manager (WordPress-linked, also owner of unit 1) | 09153031310 |
| Accountant | 09150000002 |
| Resident of unit 5 | 09150000005 |
| Platform admin (`/admin`) | 09120000000 |
| **Commercial section** — complex manager | 09150000020 |
| Commercial accountant | 09150000022 |
| Shop tenant (unit G3) | 09150000021 |
| Shop owner (unit G5) | 09150000023 |

The seed reproduces the building from the reference screenshots (11 units, charges, receipts, expenses,
a pending payment notice, announcements, a poll) plus a commercial complex «مجتمع تجاری ستاره» with its own
users. Residential and commercial buildings share one engine; see `docs/COMMERCIAL-FA.md`.

## Tests

| Command | What |
|---|---|
| `npm run test:unit` | pure finance core (division methods, rounding, FIFO allocation, penalties), Jalali, money, Persian words |
| `npm run test:integration` | against a real PostgreSQL test DB (`TEST_DATABASE_URL`, default `building_finance_test`): ledger postings & reversals, reconciliation, recurring idempotency, penalties, lock dates, append-only trigger, authentication, CSRF, rate limiting, tenant isolation, roles, subscription read-only policy, file upload security, WordPress webhook (HMAC, replay window, idempotency, ordering, refund) and SSO (single-use, expiry) |
| `npm run test:e2e` | responsive smoke test: every page × 3 roles × 375/768/1440 px (needs a running server + seed data) |
| `npm run typecheck`, `npm run lint`, `npm run build` | static checks and production build |

Create the test DB once: `createdb building_finance_test && DATABASE_URL=…/building_finance_test npx prisma migrate deploy`.

## Financial integrity (summary)

* Money is `BIGINT` Rial end-to-end (`bigint` in TypeScript); display unit Rial/Toman per building.
* An append-only `ledger_entries` journal (DB trigger blocks UPDATE/DELETE) is the source of truth for
  every unit and fund balance. Edits = reversal + re-post; deletes = void with reversal; full audit trail.
* Charge shares always sum exactly to the total (largest-remainder rounding with a configurable step).
* Period lock date, DB CHECK constraints, transactions for every financial operation.

## Real functionality vs. placeholders

Implemented and tested: everything listed above. Known limitations / items needing your input:

| Item | Status |
|---|---|
| Visual design | Follows the Sightline dashboard reference (tokens in `src/app/globals.css`: canvas, cards, blue accent, KPI cards, charts, tables, chips). |
| Functional reference (`sharjbook.com`) | Not reachable either; functionality follows the 40 screenshots (which are from Sharjbook). |
| WordPress connection | Implemented on both sides and tested with simulated signed requests; **not yet connected to your real site** (URL/plugin unknown). See the checklist in WORDPRESS_INTEGRATION.md. |
| SMS (invitations, debt reminders, announcement SMS) | Provider-agnostic interface with a `log` driver that **does not send SMS**. Invitation links are shown for manual sharing; in-app notifications always work. Needs a provider choice (e.g. Kavenegar) + credentials. |
| PDF export | Print-optimized pages + browser "Save as PDF" (reliable Persian shaping). Excel export produces real `.xlsx`. |
| Live support chat (screen 03) | Replaced by tickets (platform admins answer in `/admin`). |
| Members chat icon | Not implemented. |
