# API Reference

JSON over HTTPS. Authentication: session cookie `bf_session` (set by login / SSO / invitation accept).
Mutations must be same-origin (`Origin` checked). Money fields are **Rial digit strings** (e.g. `"12500000"`),
dates are ISO `YYYY-MM-DD` (Gregorian; the UI converts from/to Jalali). Errors:

```json
{ "error": { "code": "VALIDATION", "message": "اطلاعات وارد شده معتبر نیست.", "details": { "amount": "مبلغ باید بیشتر از صفر باشد" } } }
```

Codes: `UNAUTHENTICATED 401`, `FORBIDDEN 403`, `SUBSCRIPTION_READ_ONLY 403`, `FEATURE_NOT_IN_PLAN 403`,
`NOT_FOUND 404` (also used for other tenants' resources), `CONFLICT 409`, `PERIOD_LOCKED 409`,
`VALIDATION 422`, `RATE_LIMITED 429`, `INTERNAL 500`.

Permission names refer to `src/server/permissions.ts`; "write" means permission **and** an active subscription.

## Auth & account

| Method | Path | Notes |
|---|---|---|
| POST | `/api/auth/login` | `{identifier (mobile/email), password}` — rate limited |
| POST | `/api/auth/logout` | form post, redirects to `/login` |
| POST | `/api/auth/invitations/accept` | `{token, name, password}` |
| POST | `/api/auth/sso/callback` | form field `token` (from WordPress) |
| GET/PATCH/DELETE | `/api/notifications` | list (`?take`), mark read `{id?}`, delete `{id?}` |
| GET/POST | `/api/buildings` | memberships; create building `{name, address?, currencyUnit, startDate?}` |

## Building-scoped — prefix `/api/buildings/{buildingId}`

| Method | Path | Permission | Body / query |
|---|---|---|---|
| GET/POST | `/units` | units.read / units.write | unit: `{number, title?, blockId?, floor?, area, residentsCount, parkingInfo?, fixedCharge, description?, contacts[]}` |
| GET/PUT/DELETE | `/units/{unitId}` | member (own unit) / units.write | DELETE archives units with history |
| POST | `/units/{unitId}/opening` | finance.write | `{amount, direction: DEBIT\|CREDIT, payer?}` |
| POST, PUT/DELETE | `/units/{unitId}/occupancies[/{id}]` | units.write | `{entryDate, exitDate?, description, addReminder?}` |
| POST, DELETE | `/units/{unitId}/vehicles[/{id}]` | units.write | `{type: CAR\|MOTORCYCLE, plate, ownerName, description?}` |
| GET/POST | `/charges` | member / finance.write | `{unitIds[], method, amount, manual?{unitId:amount}, categoryId, payer, date, description?, sourceExpenseId?}` |
| POST | `/charges/preview` | finance.write | same as above without category/date → `{total, shares[]}` |
| GET/PUT/DELETE | `/charges/{id}` | finance.read / finance.write | DELETE = void `{reason?}` (reversal) |
| POST | `/charges/generate` | finance.write + plan | `{until?}` recurring generation (idempotent) |
| POST | `/charges/penalties` | finance.write + plan | `{asOf, commit}` preview or post late penalties |
| GET/POST, PUT/DELETE | `/charge-rules[/{id}]` | finance.* + plan | recurring rule |
| GET/POST | `/payments` | member / finance.write | `{unitId, fundId, amount, date, method, payer, referenceCode?, description?, targetChargeItemId?}` |
| POST | `/payments/notice` | payment.notice (own unit) | resident payment notice (PENDING) |
| GET/PUT/DELETE | `/payments/{id}` | member / finance.write | DELETE = void |
| POST | `/payments/{id}/review` | finance.write | `{action:"approve", fundId}` or `{action:"reject", reason?}` |
| GET/POST | `/payments/import` | finance.write + plan | GET template xlsx; POST multipart `file` (.xlsx/.csv), `fundId` — all-or-nothing |
| GET/POST, PUT/DELETE | `/expenses[/{id}]`, `/incomes[/{id}]` | finance.* | `{categoryId, fundId, amount, date, description?}` |
| GET/POST, GET/PUT/DELETE | `/funds[/{id}]` | finance.* | fund `{name, type, bankName?, accountNumber?, isDefault, openingBalance}`; GET `/{id}` = fund ledger |
| POST, DELETE | `/transfers[/{id}]` | finance.write | `{fromFundId, toFundId, amount, date, description?}` |
| POST, DELETE | `/payouts[/{id}]` | finance.write | `{unitId, fundId, amount, date, payer, description?}` |
| POST, DELETE | `/adjustments[/{id}]` | finance.write | `{unitId, direction, amount, date, payer, reason}` |
| GET | `/statement/{unitId}` | member (own unit) | `?from&to` ledger, `?view=settlement`, `?view=open` |
| POST | `/statement/remind` | finance.write | `{unitIds?}` debt reminders |
| POST, PUT/DELETE | `/categories[/{id}]`, `/blocks[/{id}]` | building.manage | |
| PUT | `/settings` | building.manage | building settings |
| GET, PUT | `/members`, `/members/{id}` | building.manage | `{role, unitId?, isActive}` |
| POST, DELETE | `/invitations`, `/invitations/contacts`, `/invitations/{id}` | building.manage | returns invite links |
| GET/POST, PUT/PATCH/DELETE | `/announcements[/{id}]` | member / announcements.write | PATCH `{direction: up\|down}` |
| GET/POST, POST/DELETE | `/polls`, `/polls/{id}` | member + plan | POST `/{id}` `{optionId}` = vote |
| GET/POST, DELETE | `/documents[/{id}]` | member / documents.write + plan | multipart `title, description?, file` |
| GET/POST, DELETE | `/attachments`, `/attachments/{id}` | | `?type&id`; multipart `type, id, file` |
| GET | `/files/{fileId}` | authorized member | private download, `no-store`; `?inline=1` for PDF/images |
| GET/POST, PUT/DELETE | `/reminders[/{id}]`, `/contacts[/{id}]` | reminders/contacts.manage | |
| GET/POST | `/tickets` | tickets.use | `{body, smsReply}` |
| POST, PUT | `/common-areas[/{id}]`, `/reservations[/{id}]` | plan | reservation `{commonAreaId, startsAt, endsAt, note?}`; review `{status}` |
| GET | `/history` | audit.read + plan | `?type&id` audit trail |
| GET | `/reports/{key}` | reports.read | `?from&to`; keys: receipts-by-block, receipts-by-unit, unit-balances, expense, income, funds, journal |
| GET | `/export/{kind}` | per kind | `.xlsx`: receipts, charges, expenses, incomes, statement (`unitId`), units, report (`key`) |
| GET | `/search` | units.read | `?q` |
| POST | `/subscription/sync` | building.manage | pull state from WordPress |

## Integrations & admin

| Method | Path | Auth |
|---|---|---|
| POST | `/api/integrations/wordpress/webhook` | HMAC (`WORDPRESS_WEBHOOK_SECRET`) — see WORDPRESS_INTEGRATION.md |
| POST | `/api/integrations/wordpress/sso/token` | HMAC (`WORDPRESS_SSO_SECRET`) |
| POST | `/api/admin/workspaces` | platform admin — create trial workspace |
| POST | `/api/admin/tickets/{id}` | platform admin — reply `{body, close}` |
