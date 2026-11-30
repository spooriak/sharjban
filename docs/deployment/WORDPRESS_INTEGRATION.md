# WordPress Integration

WordPress stays responsible for registration, subscription sales, payments and renewals. The
application only **consumes** subscription state. Application-subscription money and building
maintenance money are completely separate (different tables, services and code paths).

> **Status:** the integration is fully implemented on both sides (application endpoints + the
> `wordpress-bridge` plugin) and covered by automated tests, but it has **not** been run against your
> real WordPress site, because no WordPress URL/credentials were available during development.
> Complete the checklist at the end of this document to connect it.

## Components

| Side | Component | Purpose |
|---|---|---|
| WordPress | `wordpress-bridge/wordpress-bridge/` plugin | Emits signed webhooks, exposes a signed sync endpoint, starts SSO |
| App | `POST /api/integrations/wordpress/webhook` | Receives subscription events |
| App | `POST /api/integrations/wordpress/sso/token` | Issues single-use login tokens (server-to-server) |
| App | `POST /api/auth/sso/callback` | Browser lands here (form POST) and gets a session |
| App | `npm run jobs:run` / "Sync now" button | Pulls subscription state for reconciliation |

## Security model

* **HMAC-SHA256 signatures** — header `X-WPB-Signature: v1=<hex(hmac(secret, "<timestamp>.<payload>"))>`
  and `X-WPB-Timestamp: <unix seconds>`. Requests older/newer than **300 s** are rejected.
* **Three separate secrets** (webhook, SSO, sync API), each ≥ 32 random chars. Rotation: set
  `SECRET=new,old` in the app, update WordPress, then remove the old value.
* **Idempotency** — every event has a unique `id`; redeliveries are acknowledged without effect
  (`subscription_events.event_id` is unique). Retries from the plugin reuse the same id.
* **Ordering** — an event older than the last applied event for that subscription is stored as
  `IGNORED` (`stale_event`) and does not change state.
* **Identity** — users are linked by `wp_user_id` only, never by e-mail. If the e-mail already belongs to
  another app account, the WordPress user is created without that e-mail.
* **SSO tokens** — 256-bit random, stored as SHA-256 hash, **60 s** TTL, consumed atomically (single use),
  delivered by an auto-submitting **POST** form (never in a URL, history or access logs), followed by
  `Referrer-Policy: no-referrer`. WordPress cookies are never shared; WordPress passwords are never stored.
* Everything over HTTPS; rate limits in the app and in Nginx.

## Webhook contract

`POST {APP_URL}/api/integrations/wordpress/webhook` (body ≤ 64 KB)

```json
{
  "id": "wpb_6f1c…",
  "type": "subscription.activated",
  "occurred_at": "2026-10-30T10:00:00Z",
  "data": {
    "wp_user_id": 123,
    "email": "owner@example.com",
    "display_name": "…",
    "subscription_id": "wcs-456",
    "plan_id": "1234",
    "status": "active",
    "start_date": "2026-10-30T10:00:00Z",
    "expires_at": "2027-10-30T10:00:00Z",
    "payment_status": "paid"
  }
}
```

| `type` | Effect in the app |
|---|---|
| `subscription.activated` | create user (by `wp_user_id`), workspace and subscription → ACTIVE, PAID |
| `subscription.renewed` | ACTIVE, PAID, new `expires_at` |
| `subscription.plan_changed` | new `plan_id` → plan code via `WP_PLAN_MAP` |
| `subscription.cancelled` | CANCELLED (write access until `expires_at`) |
| `subscription.expired` | EXPIRED (read-only) |
| `subscription.suspended` | SUSPENDED (read-only) |
| `payment.refunded` | payment REFUNDED, SUSPENDED (read-only) |

Responses: `200 {ok:true}` (also for duplicates `{duplicate:true}` and stale events `{result:"ignored"}`),
`401` bad/old signature, `422` invalid payload, `500` processing failure (the plugin retries).
`status` values accepted: `active, trial, pending-cancel, cancelled, expired, on-hold, suspended, pending`.

## Sync endpoint (WordPress side)

`GET {WORDPRESS_URL}/wp-json/wp-bridge/v1/subscriptions?wp_user_id=123`
signed with `WORDPRESS_API_SECRET` over the canonical payload
`GET /wp-bridge/v1/subscriptions?wp_user_id=123`. Returns `{ "subscriptions": [ <data objects + updated_at> ] }`.

## SSO flow

1. User (logged in to WordPress) clicks the `[wp_bridge_login_button]` button → `/?wp-bridge-sso=1`.
2. WordPress → `POST {APP_URL}/api/integrations/wordpress/sso/token` (signed with the SSO secret):
   `{wp_user_id, email, display_name, redirect?}` → `{token, expires_in: 60, callback_url}`.
3. WordPress returns an auto-submitting form `POST callback_url` with the hidden `token`.
4. App consumes the token, creates the session cookie (`HttpOnly; Secure; SameSite=Lax`), redirects to
   `/buildings` (or the relative `redirect`).

## Subscription plugin detection

The plugin supports **WooCommerce Subscriptions** and **Paid Memberships Pro** out of the box (detected
automatically and shown on *Settings → WordPress Bridge*). For any other plugin:

```php
do_action('wpb_subscription_event', 'subscription.activated', [ 'wp_user_id' => 1, 'subscription_id' => 'x-1', 'plan_id' => '10', 'status' => 'active', 'expires_at' => '2027-01-01T00:00:00Z' ]);
add_filter('wpb_user_subscriptions', function ($list, $user_id) { /* append current state */ return $list; }, 10, 2);
```

## Things to verify on the real WordPress site (checklist)

1. Which subscription/membership plugin is installed (WooCommerce Subscriptions, PMPro, MemberPress, …).
   If it is not one of the two built-in adapters, add hooks as shown above.
2. Product / level IDs of each plan → fill `WP_PLAN_MAP` (e.g. `{"1234":"basic","1235":"advanced"}`).
3. Whether the subscription end date is the "end" or "next payment" date in your setup (the adapter uses
   `end`, falling back to `next_payment`).
4. WP-Cron runs reliably (or a system cron calls `wp-cron.php`) so failed webhooks are retried.
5. WordPress can reach `https://my.yourdomain.com` and vice versa (firewalls, Cloudflare/WAF rules allowing
   `X-WPB-*` headers).

## Configuration

App `.env`: `WORDPRESS_URL`, `WORDPRESS_WEBHOOK_SECRET`, `WORDPRESS_SSO_SECRET`, `WORDPRESS_API_SECRET`,
`WORDPRESS_SSO_PATH`, `WORDPRESS_RENEW_PATH`, `WP_PLAN_MAP`, `WP_DEFAULT_PLAN_CODE`.

WordPress: upload `wordpress-bridge/wordpress-bridge` to `wp-content/plugins/`, activate, then
*Settings → WordPress Bridge*: application URL + the same three secrets (or, preferably, in `wp-config.php`):

```php
define('WPB_APP_URL', 'https://my.yourdomain.com');
define('WPB_WEBHOOK_SECRET', '…');
define('WPB_SSO_SECRET', '…');
define('WPB_API_SECRET', '…');
```

Test: activate a test subscription → the event appears under *Settings → WordPress Bridge* as
`delivered` and in the app's `/admin` page as `PROCESSED`; then click the login button.

## Access policy summary

ACTIVE / TRIAL (before expiry), CANCELLED (until expiry) → read + write. EXPIRED, SUSPENDED, past expiry
or no subscription → read-only. Nothing is ever deleted because of subscription state.

## «شارژبان» theme (sharjban.tarhulu.com) — verified end to end

The site uses the theme's built-in commerce (no WooCommerce). The plugin's `WPB_Adapter_Sharjban`:

| Theme event | Bridge event | App effect |
|---|---|---|
| `sharjban_order_paid` (first payment for a building) | `subscription.activated` | new workspace + **building auto-created** with the checkout building name; `unit_limit` = purchased units |
| `sharjban_order_paid` (same user + building again) | `subscription.renewed` | new expiry / plan / unit cap |
| admin "extend days" on a subscription | `subscription.plan_changed` | new expiry |
| subscription trashed / restored | `subscription.suspended` / `plan_changed` | read-only / active again |
| expiry | (none needed) | app enforces `expires_at` |

* Plan keys `free`/`basic`/`advanced` are used directly as app plan codes (no `WP_PLAN_MAP` needed).
* Users are created by `wp_user_id`; the theme's placeholder e-mails (`…@….invalid`) are ignored and the
  verified mobile is stored.
* Free signups («شروع رایگان») get a free-plan workspace on first login; a later purchase for the same
  building upgrades it in place.
* Logged-out SSO users are sent to the theme's mobile/OTP page (`/auth/?redirect_to=…`).
* Set the theme option «آدرس اپلیکیشن» to `https://sharjban.tarhulu.com/?wp-bridge-sso=1` so the
  account page button «ورود به پنل ساختمان» signs users in.

Verified against a real WordPress 6 + the theme in Docker: purchase → webhook → building, renewal, admin
extension, trash/restore, signed sync endpoint, browser SSO from the account page.


## Commercial plans (بخش تجاری)

A subscription is for one product line. The app treats a plan as commercial when the plan id/key starts
with `commercial-`, `biz-` or `tejari-` (e.g. `commercial-basic`), when `WP_PLAN_MAP` maps it to
`commercial:<plan>`, or when the payload carries `"building_kind": "commercial"` (the Sharjban adapter sends
it from the `_building_kind` subscription meta). The provisioned building is then a commercial complex, and
the customer cannot create a building of the other kind with that subscription.
