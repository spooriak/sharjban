# Data Model

Authoritative definition: `prisma/schema.prisma` (PostgreSQL 16, Prisma 7). Additional SQL in
`prisma/migrations/*` adds CHECK constraints and the append‑only trigger on `ledger_entries`.

## Conventions

* Primary keys: `cuid` strings. Column names are `snake_case` (`@map`), tables plural (`@@map`).
* `created_at` / `updated_at` on every mutable table.
* **Money**: `BIGINT` in **Rial** (integer). The display unit (Rial/Toman) is a per‑building setting;
  conversion happens only at the UI boundary (`1 Toman = 10 Rial`). JS code uses `bigint` end to end —
  never `number` — for amounts (`src/server/finance/money.ts`).
* **Dates** of financial documents: `DATE` (no time zone ambiguity). The UI uses the Jalali calendar;
  conversion is done in `src/lib/jalali.ts`.
* **Tenant isolation**: every building‑owned table has `building_id` (directly, or through a parent that
  has it), and every service query filters by the `buildingId` of the authorized context.

## Entity groups

### Identity & SaaS
| Table | Purpose |
|---|---|
| `users` | People. `wp_user_id` (unique) links WordPress accounts; `password_hash` (scrypt) only for invited members using local login. WordPress passwords are never stored. |
| `sessions` | Server‑side sessions; only the SHA‑256 hash of the cookie token is stored. |
| `sso_tokens` | Single‑use SSO tokens (hash, 60 s TTL, `consumed_at`). |
| `workspaces`, `workspace_members` | The customer account that owns buildings and the subscription. |
| `subscriptions` | One per workspace: `wp_subscription_id`, `wp_user_id`, `plan_id`, `plan_code`, `status` (ACTIVE/TRIAL/EXPIRED/CANCELLED/SUSPENDED), `payment_status`, `starts_at`, `expires_at`, `last_event_at`, `last_synced_at`. |
| `subscription_events` | Webhook log; `event_id` unique ⇒ idempotency; payload, status, error. |

### Building structure
| Table | Purpose |
|---|---|
| `buildings` | `kind` RESIDENTIAL / COMMERCIAL (product line; see `docs/COMMERCIAL-FA.md`). Settings: currency unit, rounding step, area weight for combined division, start date, lock date, penalty settings, resident visibility. |
| `building_members` | `(building, user, role, unit?)`. Roles: ADMIN, ACCOUNTANT, BOARD_MEMBER, OWNER, TENANT, RESIDENT. |
| `invitations` | Single‑use invitation tokens (hashed). |
| `blocks` | Blocks of a complex (report "receipts by block"). |
| `units` | number (unique per building), title, business name + activity (commercial units), block, floor, area `NUMERIC(10,2)`, residents count, parking, fixed charge, description. |
| `unit_contacts` | Contacts per unit (owner / tenant / owner‑resident, mobile, SMS flag). |
| `unit_occupancies` | Resident turnover (entry/exit). |
| `vehicles` | Car / motorcycle plates. |

### Finance — master data
| Table | Purpose |
|---|---|
| `funds` | Financial accounts / cash boxes (صندوق), cash or bank. |
| `categories` | `kind` EXPENSE (also used as debt type) or INCOME. `system_key` marks non‑deletable system categories (`PERIODIC_CHARGE`, `LATE_PENALTY`). |
| `charge_rules` | Recurring charge definitions (method, amount, payer, units, day of Jalali month, period range). |

### Finance — documents (business records)
| Table | Ledger effect |
|---|---|
| `charge_batches` + `charge_items` | Each item: UNIT +amount. Batch has `version`, `status` (ACTIVE/VOIDED), `rule_id`+`period_key` (unique ⇒ idempotent generation), `source_expense_id` (unique ⇒ expense converted once), `is_penalty`. |
| `payments` | APPROVED: UNIT −amount and FUND +amount. PENDING/REJECTED: no effect. `receipt_number` sequential per building. |
| `expenses` | FUND −amount |
| `incomes` | FUND +amount |
| `fund_transfers` | FUND(from) −amount, FUND(to) +amount |
| `unit_payouts` | UNIT +amount, FUND −amount |
| `unit_adjustments` | UNIT ±amount (discounts / corrections) |
| `opening_balances` | UNIT ±amount or FUND ±amount, dated on the building start date |

### Finance — ledger (`ledger_entries`)
Append‑only journal, the **single source of truth for balances**.

* `account` UNIT|FUND, `unit_id` / `fund_id`, `payer` (resident/owner, unit entries), `amount` (signed BIGINT),
  `date` (value date), `source_type` + `source_id`, `charge_item_id`, `description`,
  `reversal_of_id` (unique: an entry can be reversed at most once), `created_by_id`, `created_at`.
* A DB trigger rejects `UPDATE` and `DELETE` on this table.
* Editing a document = reverse its active entries (same value date, negated amount) + post new entries.
  Voiding = reverse only. *Active entries* = entries that are not reversals and have not been reversed.
* Balance of an account at date *D* = `SUM(amount) WHERE date <= D` (reversals net to zero).
* Reconciliation invariant (tested): for each account, ledger balance = balance recomputed from active
  documents.

### Files & communication
`attachments` (private files, sha256, mime, size, storage key), `building_documents`, `announcements`,
`polls` / `poll_options` / `poll_votes` (one vote per user), `notifications`, `reminders`, `contacts`,
`tickets` / `ticket_messages`, `common_areas` / `reservations`.

### Audit
`audit_logs`: actor, building, action (`charge.create`, `payment.approve`, …), entity type/id, before/after
JSON snapshots, IP, timestamp. The "History" (تاریخچه) buttons read from this table.

`counters`: per‑building sequences (receipt numbers) incremented with `UPDATE … RETURNING` inside the
document transaction.

## Relationships (summary)

```
Workspace 1─1 Subscription 1─* SubscriptionEvent
Workspace 1─* Building 1─* BuildingMember *─1 User
Building 1─* Block 1─* Unit 1─* UnitContact / UnitOccupancy / Vehicle
Building 1─* Fund, Category, ChargeRule
ChargeRule 1─* ChargeBatch 1─* ChargeItem *─1 Unit
Expense 1─0..1 ChargeBatch (register as debt)
Payment *─1 Unit, *─1 Fund, *─0..1 ChargeItem (target)
Every financial document 1─* LedgerEntry (source_type, source_id)
```

## Constraints & indexes (highlights)

* Unique: `units(building_id, number)`, `funds(building_id, name)`, `categories(building_id, kind, name)`,
  `blocks(building_id, number)`, `charge_batches(rule_id, period_key)`, `payments(building_id, receipt_number)`,
  `poll_votes(poll_id, user_id)`, `subscription_events(event_id)`, `users(wp_user_id)`.
* CHECK (migration SQL): amounts `> 0` on documents; `charge_items.amount >= 0`; ledger UNIT rows require
  `unit_id`, FUND rows require `fund_id`; transfer from ≠ to; `units.area >= 0`; `residents_count >= 0`.
* Indexes on `(building_id, date)` for every document table and on ledger `(building_id, account, unit_id|fund_id, date)`.
