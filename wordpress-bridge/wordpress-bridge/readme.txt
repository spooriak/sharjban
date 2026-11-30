=== WordPress Bridge ===
Requires at least: 6.0
Requires PHP: 7.4
Stable tag: 1.4.0
License: GPLv2 or later

Connects WordPress subscriptions to the Building Finance application.

== Features ==
* Signed (HMAC-SHA256 + timestamp) webhooks for subscription activated / renewed / plan changed / cancelled / expired / suspended and payment refunded.
* Automatic retries with exponential backoff (WP-Cron), idempotent event IDs, event log under Settings → WordPress Bridge.
* Signed REST endpoint for subscription reconciliation: GET /wp-json/wp-bridge/v1/subscriptions?wp_user_id=ID
* Single sign-on via short-lived single-use tokens (shortcode [wp_bridge_login_button] or /?wp-bridge-sso=1).
* Built-in adapters: «شارژبان» theme commerce (sharjban_order_paid), WooCommerce Subscriptions, Paid Memberships Pro. Others: do_action('wpb_subscription_event', $type, $data) and filter 'wpb_user_subscriptions'.

== Installation ==
1. Upload the wordpress-bridge folder to wp-content/plugins and activate it.
2. Settings → WordPress Bridge: set the application URL and the three secrets (same values as in the application's .env), or define WPB_APP_URL, WPB_WEBHOOK_SECRET, WPB_SSO_SECRET, WPB_API_SECRET in wp-config.php.
3. Make sure WP-Cron runs (or configure a real cron calling wp-cron.php) so failed webhooks are retried.
