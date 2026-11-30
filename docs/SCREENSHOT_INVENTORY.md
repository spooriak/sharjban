# Screenshot Inventory

Source: `references/screenshots/` (40 screenshots, 3412×1764, captured 2026‑10‑30 from the Sharjbook
admin panel, version 6.2.22, logged in as the *executive manager* (مدیر اجرایی) of a residential
building with 11 units). Files are numbered `NN_HH.MM.SS.png` in capture order.

Legend for "Scope" column:
**MVP** = implemented in v1 · **Gated** = implemented, plan‑gated · **Adapted** = implemented with a
documented change · **Deferred** = documented only (reason given).

## Global shell (all screens)

| Element | Observation | Behaviour to implement |
|---|---|---|
| Right sidebar (RTL) | Logo + subtitle "سامانه مدیریت آپارتمان", hamburger (collapse), theme toggle (moon/sun). Three groups: **فهرست** (Dashboard, Statement, Charges & debts, Receipts, Expenses, Common areas 💎, Reminders, Contact book), **اطلاعات اولیه** (Units, Building documents 💎, Announcements, Settings, System reports), **بیشتر** (Ticket, Subscription). Version label at bottom. Active item = filled teal pill. Diamond icons mark premium features. | Persistent sidebar on ≥lg, drawer on mobile. Items are filtered by the user's role. Premium items show a plan badge and are gated server‑side. |
| Top bar | Bell with unread badge, chat (members), search, support (headset), help (?), building chip (avatar + building name). | Notifications dropdown, global search (units / people / contacts), help link, building switcher. Live chat → replaced by tickets (see 37). |
| Theme | Screenshot 40 shows full dark mode. | Light/dark themes via CSS variables, persisted per device. |

## Per‑screen inventory

| # | Page | Purpose & layout | Inputs / table columns | Actions | Data (DB) | Roles | Scope |
|---|---|---|---|---|---|---|---|
| 01 | Dashboard (داشبورد) | KPI cards: **Fund balance** (موجودی صندوق, green) and **Receivable from units** (طلب از واحدها, orange). Card **Debtor units** list (unit no., name, debt in red, chevron to unit statement). Card **Expenses** donut/pie by category with Jalali date‑range picker + print, legend with amount and %. | Date range (default: current fiscal month window) | PDF export of debtor list; print expense card; click debtor → statement | funds + ledger sums; unit balances; expenses grouped by category | Admin, accountant, board (full); residents see own balance card | MVP |
| 02 | Notifications dropdown | Popover "اعلانات": cards (title "بدهی جدید", text "بدهی جدیدی به مبلغ … برای شما ثبت شد", building, relative time "۵ روز قبل"). Buttons: notification list, mark all read. | – | Open list page, mark all read | notifications | All | MVP |
| 03 | Support chat modal | Chat with support team (welcome message, user messages, timestamps, image attach). | message text | send | – | All | **Adapted** → ticket system (37); real‑time chat is out of scope for v1 |
| 04 | Building switcher | Popover: current building, role "مدیر اجرایی", *Buildings list*, list of memberships (same building as admin and as *resident of unit 5*), **Create building**, **Logout**, subscription line "اعتبار: ۴۱۸ روز گذشته" (expired 418 days ago). | – | switch building/membership, create building, logout | building_members, subscription | All | MVP |
| 05 | Notifications page | Two panes: list (card per notification, read icon, delete icon, relative time, "delete all") and detail pane (empty state "اعلانی انتخاب نشده است!"). | – | select, mark read, delete, delete all | notifications | All | MVP |
| 06 | Statement (صورت وضعیت) | Header summary: total debt & total prepayment. Left pane: searchable list of units "N – name" with *debt* (red), *prepayment* (green) or *amount 0*, kebab menu. Right pane: selected unit, date‑range chip, tabs **Financial turnover** (گردش مالی) and **Debt settlement** (تسویه بدهی). Ledger rows: title, date, description, amount (red debit / green credit) and running balance labelled بدهی/بستانکار; first row "مانده از قبل – تا قبل از تاریخ …" (carried balance). PDF export, download. Print + envelope (send reminder) icons on the list. | search, date range | print list, send debt reminder, unit ledger PDF, settle tab | unit ledger, opening balance | Admin/accountant/board: all units. Residents: own unit only | MVP |
| 07 | Charges & debts (شارژ و بدهی) | Subtitle "از ۱ مهر ۱۴۰۵ تا ۸ آبان ۱۴۰۵ – همه بدهی‌ها". Table: date, amount, split (تفکیک: ساکن/مالک), type, unit ("-" = group), description; row actions **History 💎**, **Edit**, **Delete**; total row. Search, filter, kebab; FAB **+**. | filter: date range, type, unit, payer | create, edit, delete (void), history | charge batches + items | Admin, accountant (write); board (read) | MVP |
| 08–09 | Edit group debt (ویرایش بدهی گروهی) | Modal: units multi‑select ("11 واحد"), **Debt type*** (category), **Division method*** (روش تقسیم), **Date*** (Jalali picker, min 1400/01/01), Description (0/100). "Units" section: one row per unit "واحد N (name) – متراژ / نفرات" with editable amount input; total "مجموع: ۱۰,۵۰۰,۰۰۰ ریال". Footer: Add attachment 💎, Cancel, Save. | units[], categoryId, method, date, description, per‑unit amounts, attachment | recompute on method change, manual override per unit, save | charge_batches, charge_items, attachments | Admin, accountant | MVP |
| 10 | Debt type dropdown | Searchable list: Elevator maintenance, Public electricity bill, Building gathering, **Periodic building charge**, Building repairs. | search | select | categories (kind = EXPENSE) | – | MVP |
| 11 | Division method dropdown | Options: *Per persons* (به نسبت نفرات), *Per area* (به نسبت متراژ), *Equal among occupied units* (مساوی بین واحدهای پر), *Area + persons combined* (ترکیب متراژ و نفرات), *Unit default charge* (شارژ پیشفرض واحد), *Per unit* (هر واحد – fixed amount each), plus an option cut off at the top (assumed *Equal*). | – | – | pure calculation service | – | MVP |
| 12 | Receipts (دریافتی‌ها) | Subtitle period + "همه واحدها". Table: status ✓, date, amount, unit, description (bank SMS text). Total row. Search, filter, kebab, FAB. | filter: date range, unit, status, fund | – | payments | Admin/accountant write; residents see own | MVP |
| 13 | Receipts FAB expanded | **Register receipt from Excel** and **Register receipt**. | file upload | bulk import | payments | Admin, accountant | MVP (xlsx/csv) |
| 14 | Receipts kebab | **Refresh**, **Excel export**, **PDF export**. | – | export | – | – | MVP |
| 15 | View payment notice (مشاهده اعلام واریزی) | Unit, amount, date, tracking code/description. Buttons: Close, **Receive invoice** (دریافت فاکتور), **Reject** (عدم تایید). | – | approve / reject / print receipt | payments.status | Admin/accountant | MVP |
| 16 | Expenses (هزینه‌ها) | Table: date, amount, type, description; actions History 💎, **Register as debt** (ثبت در بدهی), Edit, Delete; total. | filters | create/edit/void, convert to group debt | expenses | Admin/accountant | MVP |
| 17 | Edit expense | Expense type*, Amount* (with amount in words in Toman: "یک میلیون و دویست هزار تومان"), Date*, Description (100), attachment 💎. | – | save | expenses, attachments | Admin/accountant | MVP (+ fund selector) |
| 18 | Common areas (مدیریت مشاعات) 💎 | Jalali month calendar; toggle **Sessions / Reservations**; tabs "All reservations & sessions" / "Requests list"; toast "پلن شما قابلیت استفاده از این ویژگی را ندارد." | – | – | common_areas, reservations | Admin approve; residents request | Gated (simplified) |
| 19 | Reminders (یادآوری) | Calendar / List toggle, Jalali month view with today highlighted, empty state "موردی برای نمایش موجود نیست!". | – | create, done, delete | reminders | Admin/accountant/board | MVP |
| 20 | Contact book (دفترچه تماس) | Search + list, empty state. | name, phone, category | CRUD | contacts | Admin/accountant/board | MVP |
| 21 | Units (واحدهای ساختمان) | "تعداد واحد: ۱۱". Table: plate/number (پلاک), title, persons, area, fixed charge (Rial); **Unit info** button; totals row (36 persons, 1400 m², 10,500,000). Filter "همه", search, kebab, FAB **Send invitation SMS**. | – | create, edit, invite | units | Admin (write), accountant/board (read) | MVP |
| 22–23, 27 | Edit unit – Unit info tab | Number*, title; **Residents list**: mobile*, role* (مالک / مستاجر / ساکن و مالک), name*, SMS enabled*; delete; "add a mobile number"; residents count (نفر), area (m²), fixed charge (Rial, words in Toman), description (100), **Initial values** button. | – | save | units, unit_contacts | Admin | MVP |
| 24, 26 | Edit unit – Resident turnover (گردش ساکنین) | Table: entry date, exit date, description, edit/delete; form: entry date*, exit date, description*, toggle "record vacancy date in reminders". | – | CRUD, auto reminder | unit_occupancies, reminders | Admin | MVP |
| 25 | Edit unit – Plates (پلاک‌ها) | Car / Motorcycle radio, Iranian plate input (2 digits, letter, 3 digits, region), owner name*, description. | – | CRUD | vehicles | Admin | MVP |
| 28 | Edit initial values (ویرایش مقادیر اولیه) | Amount* (Rial, words), Type* (debtor/creditor). | – | save | unit opening balance → ledger | Admin/accountant | MVP |
| 29–30 | Send invitation to residents | Template text with building name + app links; searchable checklist of contacts (name, unit, active/inactive in app, mobile). Cancel / Send. | selected contacts | send SMS invite | invitations, sms log | Admin | **Adapted**: creates invite links; SMS goes through a pluggable SMS provider (dev driver logs only, see ARCHITECTURE) |
| 31 | Building documents (اسناد ساختمان) 💎 | Description "documents viewable by members", empty state, FAB. | title, file | upload, download, delete | documents, attachments | Admin upload; all members view | Gated |
| 32–33 | Announcements (اطلاع رسانی) | Tabs **News**, **Poll 💎**, **SMS 💎**. Cards: title, Jalali date, body, drag handle, kebab. "Create news" modal: title* (0/50), body*. | – | create, edit, delete, reorder | announcements | Admin create; all read | News MVP; Poll gated (simple); SMS **Deferred** (needs SMS provider) |
| 34 | Settings (تنظیمات) | Card "Data & personalization – manage blocks, funds, expense types, income types and payments to units". | – | open sub‑settings | blocks, funds, categories, building settings | Admin | MVP |
| 35–36 | System reports (گزارشات سیستم) | Searchable report list; report "Aggregated receipts by block": block no., block title, amount, last receipt date, receipt count, total; date range, filter, kebab. | date range | export | payments grouped by block | Admin/accountant/board | MVP (+ more reports) |
| 37 | Ticket (تیکت) | Notes; textarea (0/400) + "receive reply by SMS" + Send; ticket cards with number, date, body, collapsible support reply. | text | create, reply (platform admin) | tickets, ticket_messages | Admin | MVP |
| 38–39 | Subscription (اشتراک) | Plans Free / Basic 💎 / Advanced 🔶; per‑unit monthly price, 3/6/12 months; feature lists; purchase history; FAQ. | – | buy | – | Admin | **Adapted**: sales stay in WordPress. Page shows current plan/status/expiry/history and links to WordPress to buy/renew |
| 40 | Dashboard (dark) | Same as 01 in dark theme. | – | – | – | – | MVP |

## Features explicitly *not* derived from screenshots

* Income (درآمد) registration and fund transfers: not shown as pages, but income types and funds are
  managed in Settings (34) and listed in the Basic plan (38: "مدیریت درآمد", "مدیریت صندوق و انتقال
  بین حساب‌ها"). Implemented as MVP.
* Late penalties / good‑payer discounts ("مدیریت خوش حسابی و جریمه", 38): implemented as an explicit,
  admin‑triggered calculation (no silent automatic postings).
* Member/role management ("مدیریت دسترسی کاربران", 38): implemented (Settings → Members).
