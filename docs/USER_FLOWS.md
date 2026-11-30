# User Flows

Roles: **ADMIN** (مدیر ساختمان / مدیر اجرایی), **ACCOUNTANT** (حسابدار), **BOARD_MEMBER** (عضو هیئت مدیره),
**OWNER** (مالک), **TENANT** (مستاجر), **RESIDENT** (ساکن). Full matrix in `ARCHITECTURE.md §Authorization`.

Every flow below is server‑validated (Zod), permission‑checked, tenant‑scoped by `buildingId`, blocked
when the workspace subscription is read‑only, executed in a DB transaction and written to the audit log.

---

## F1. Account provisioning & login

1. User registers and buys a plan on WordPress.
2. WordPress Bridge plugin sends `subscription.activated` (HMAC‑signed) → `POST /api/integrations/wordpress/webhook`.
3. App verifies signature + timestamp (±5 min), stores the event (unique `eventId` ⇒ idempotent), upserts
   `User` by `wpUserId`, upserts `Workspace` (owner = user) and `Subscription` by `wpSubscriptionId`.
4. User clicks **"ورود به سامانه مدیریت ساختمان"** in WordPress. WordPress (server‑side, HMAC) calls
   `POST /api/integrations/wordpress/sso/token` → app returns a single‑use token (TTL 60 s, stored hashed).
5. WordPress renders an auto‑submitting **POST** form to `/api/auth/sso/callback` (token never in a URL).
6. App atomically consumes the token, creates a DB session, sets `HttpOnly; Secure; SameSite=Lax`
   cookie, redirects to `/buildings` (or the last building).
7. First visit with no building → **Create building** form (name, address, currency unit Rial/Toman).
   Creator becomes ADMIN. Default funds ("صندوق ساختمان"), categories and blocks are seeded.

Invited members (owners/tenants/staff) never need WordPress: the admin creates an invitation (F11) and
the member sets a password via a one‑time link, then logs in at `/login` with mobile/email + password.

## F2. Building switching (screens 04)

Building chip → popover with all memberships (building + role / unit), *Buildings list*, *Create
building*, *Logout*, subscription remaining days. Selecting navigates to `/b/{buildingId}/dashboard`.
Server re‑checks membership on every request (URL tampering ⇒ 404).

## F3. Units (screens 21–28)

* **List**: number, title, persons, area, fixed charge, totals; search; filter by block / occupied.
* **Create / edit** (modal, tabs):
  * *Unit info*: number* (unique per building), title, block, floor, area (m², 2 decimals), residents count,
    parking, fixed charge (money input with amount in words), description (≤100). *Contacts*: name*,
    mobile* (09xxxxxxxxx), relation* (OWNER / TENANT / OWNER_RESIDENT), SMS enabled.
  * *Initial values*: opening balance amount + type (DEBTOR / CREDITOR) ⇒ posts `OPENING` ledger entry
    dated the building's start date; editing reverses and re‑posts.
  * *Resident turnover*: entry date*, exit date, description*; toggle "record vacancy in reminders"
    ⇒ creates a Reminder on the exit date.
  * *Vehicles*: car / motorcycle, Iranian plate parts, owner name*, description.
* Deleting a unit is only possible when it has no ledger entries; otherwise it can be archived.

## F4. Group debt / charge (screens 07–11)

1. Admin/accountant clicks **+** on *Charges & debts*.
2. Form: units (default all active), **debt type*** (expense category), **division method***, payer
   (resident / owner), **date*** (Jalali), description, total amount (or per‑unit amount, depending on
   method), optional attachment.
3. On any change the client calls `POST …/charges/preview` (server calculation service, the single source of
   truth). Shares are shown per unit with area/persons; the user may override any share (method becomes
   MANUAL for that batch). Footer shows the total.
4. **Save** ⇒ transaction: `ChargeBatch` + `ChargeItem` per unit (amount > 0) + one `LedgerEntry`
   (UNIT, +amount) per item + notification "بدهی جدید" to the unit's linked users + audit log.
5. **Edit** ⇒ reverse all current entries, post new ones, bump `version`, audit before/after.
6. **Delete** ⇒ *void*: status VOIDED + reversal entries (never physically deleted).
7. **History** ⇒ audit trail of the batch (who / when / what changed).

Division methods (calculation service `server/finance/charge-calculator.ts`):
EQUAL, EQUAL_OCCUPIED, BY_AREA, BY_PERSONS, AREA_AND_PERSONS (weight configurable, default 50/50),
UNIT_DEFAULT (each unit's fixed charge), FIXED_PER_UNIT, MANUAL. Shares are integer Rials, rounded to the
building's rounding step, and always sum exactly to the total (largest‑remainder distribution).

## F5. Recurring charges

Settings → *Recurring charges*: rule = name, category, method, amount, payer, units (all or list), day of
Jalali month, start period, optional end period, active flag. **Generate due charges** (button, or the
daily `npm run jobs:run` cron) creates one ChargeBatch per rule per Jalali month; uniqueness
`(ruleId, periodKey)` makes generation idempotent.

## F6. Receipts / payments (screens 12–15)

* **Admin registers a receipt**: unit*, amount*, date*, fund* (destination), method (cash, card, transfer,
  cheque, online, other), reference/tracking code, description, payer (resident / owner), optional target
  charge, attachment ⇒ status APPROVED, ledger: UNIT −amount, FUND +amount.
* **Resident submits a payment notice** (اعلام واریزی) for their own unit ⇒ status PENDING (no ledger
  effect) + notification to admins.
* **Admin reviews** (screen 15): *Approve* (choose fund) ⇒ ledger postings; *Reject* (reason) ⇒ REJECTED;
  *Receipt* ⇒ printable receipt (رسید) page.
* **Excel import** (screen 13): upload `.xlsx`/`.csv` with columns *unit, amount, date (Jalali), description,
  reference*; server validates every row, returns a row‑level report; nothing is written unless all rows
  are valid (all‑or‑nothing transaction).
* **Export**: Excel (`.xlsx`) and print/PDF (browser print to PDF with a dedicated print layout).
* Edit / void follow the reversal rules of F4.

## F7. Expenses (screens 16–17)

Form: category*, amount*, date*, fund* (paying account), description, attachment. ⇒ FUND −amount.
**Register as debt** (ثبت در بدهی): opens the group‑debt form pre‑filled with the expense's category,
amount, date and description; the created batch stores `sourceExpenseId` (an expense can be converted
once; the button then shows the linked batch).

## F8. Incomes, funds, transfers

* Income: category*, amount*, date*, receiving fund*, description ⇒ FUND +amount.
* Funds: name, type (cash / bank), bank account details, opening balance (posts `OPENING` fund entry).
* Transfer: from fund*, to fund* (≠), amount*, date*, description ⇒ two FUND entries.
* Payment to unit (پرداختی به واحد, e.g. refund of prepayment): unit*, fund*, amount*, date* ⇒
  UNIT +amount, FUND −amount.

## F9. Statement (screen 06)

Left: units with current balance (debt red / prepayment green / zero) + totals header; search; print;
"send reminder" (in‑app notification to debtors, SMS when a provider is configured).
Right (selected unit): date range; **Financial turnover**: carried balance row ("مانده از قبل") + entries
in the range with running balance and debtor/creditor label; **Debt settlement**: each charge with paid /
remaining / status from FIFO allocation (targeted payments first). Export: print/PDF and Excel.
Residents see only their own unit(s).

## F10. Dashboard (screens 01, 40)

Fund balance (sum of all fund balances), receivable from units (sum of positive unit balances), debtor
units list (→ statement), expenses by category for a date range (donut + legend with amount and %),
income vs expense by month (bar). Residents see their own balance and the building announcements.

## F11. Members & invitations (screens 29–30)

Admin → *Members*: list memberships, change role, revoke. *Invite*: choose unit contacts (or enter
mobile/email + role + unit) ⇒ `Invitation` with a single‑use token (7 days). The app shows a copyable
link and sends an SMS when a provider is configured. Accepting: set name + password ⇒ `User` +
`BuildingMember`.

## F12. Notifications (screens 02, 05)

Created by services (new debt, payment notice submitted/approved/rejected, announcement published,
ticket replied). Bell shows unread count; dropdown latest 5; page with detail pane, mark read, delete,
delete all.

## F13. Announcements (screens 32–33)

News: title* (≤50), body*; ordered by pinned/sort order then date; edit/delete; reorder (move up/down).
Polls (plan‑gated): question, options, one vote per member, results. SMS tab: deferred (no provider).

## F14. Documents (screen 31, plan‑gated)

Admin uploads PDF/image/office docs with title; all members of the building can list/download through
an authorized, non‑cacheable endpoint.

## F15. Reminders & contacts (screens 19–20)

Reminders: title*, date*, description, done; Jalali calendar and list views.
Contacts: name*, phone*, category (e.g. plumber, elevator), description; search.

## F16. Reports (screens 35–36)

Report hub with search: receipts by block, income report, expense report (by category), fund balances
and fund transactions, unit balances (debtors/creditors), unit statement, all transactions (journal).
All support a Jalali date range; Excel export and print.

## F17. Tickets (screen 37)

Building admin sends a request (≤400 chars) to the platform team; platform admins (`/admin`) reply;
reply creates a notification.

## F18. Subscription (screens 04, 38–39)

`/b/{id}/subscription`: plan, status, start/expiry, remaining days, payment status, last sync, event
history; buttons *Renew / upgrade on website* (→ `WORDPRESS_URL` + configured path) and *Sync now*.
When read‑only, a banner explains the state and all write actions are disabled (and rejected by the API
with `SUBSCRIPTION_READ_ONLY`).

## F19. Common areas (screen 18, plan‑gated, simplified)

Admin defines common areas (e.g. hall, gym). Members request a reservation (area, date, start/end time,
note); admin approves/rejects; calendar shows approved reservations. Overlapping approved reservations
for the same area are rejected.
