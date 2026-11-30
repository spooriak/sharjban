<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Maps subscription-plugin events to bridge events. Supported out of the box:
 *  - WooCommerce Subscriptions
 *  - Paid Memberships Pro
 *  - Any other plugin via: do_action('wpb_subscription_event', $type, $data)
 * Event types: subscription.activated | subscription.renewed | subscription.plan_changed |
 *              subscription.cancelled | subscription.expired | subscription.suspended | payment.refunded
 */
class WPB_Adapters
{
    public static function detected()
    {
        $out = array();
        if (WPB_Adapter_Sharjban::detected()) {
            $out[] = 'قالب شارژبان';
        }
        if (class_exists('WC_Subscriptions') || function_exists('wcs_get_subscription')) {
            $out[] = 'WooCommerce Subscriptions';
        }
        if (defined('PMPRO_VERSION')) {
            $out[] = 'Paid Memberships Pro';
        }
        return $out;
    }

    public static function init()
    {
        // Generic hook for custom integrations.
        add_action('wpb_subscription_event', function ($type, $data) {
            WPB_Dispatcher::dispatch((string) $type, (array) $data);
        }, 10, 2);

        // The Sharjban theme's functions are defined after plugins load, so register its hooks unconditionally;
        // they only fire when the theme triggers them.
        WPB_Adapter_Sharjban::init();
        if (function_exists('wcs_get_subscription') || class_exists('WC_Subscriptions')) {
            self::init_woocommerce();
        }
        if (defined('PMPRO_VERSION')) {
            self::init_pmpro();
        }
    }

    private static function iso($mysql_gmt)
    {
        if (!$mysql_gmt || $mysql_gmt === '0') {
            return null;
        }
        $ts = strtotime($mysql_gmt . ' UTC');
        return $ts ? gmdate('Y-m-d\TH:i:s\Z', $ts) : null;
    }

    private static function user_fields($user_id)
    {
        $u = get_userdata($user_id);
        return array(
            'wp_user_id'   => (int) $user_id,
            'email'        => $u ? $u->user_email : null,
            'display_name' => $u ? $u->display_name : null,
        );
    }

    /* ---------------- WooCommerce Subscriptions ---------------- */

    public static function wcs_payload($subscription)
    {
        $plan_id = '';
        foreach ($subscription->get_items() as $item) {
            $plan_id = (string) ($item->get_variation_id() ? $item->get_variation_id() : $item->get_product_id());
            break;
        }
        $end = $subscription->get_date('end');
        $next = $subscription->get_date('next_payment');
        $status = $subscription->get_status();
        $map = array('active' => 'active', 'pending-cancel' => 'pending-cancel', 'cancelled' => 'cancelled', 'expired' => 'expired', 'on-hold' => 'on-hold', 'pending' => 'pending');
        return array_merge(self::user_fields($subscription->get_user_id()), array(
            'subscription_id' => 'wcs-' . $subscription->get_id(),
            'plan_id'         => $plan_id ? $plan_id : 'unknown',
            'status'          => isset($map[$status]) ? $map[$status] : 'pending',
            'start_date'      => self::iso($subscription->get_date('start')),
            // Access ends at the end date, otherwise at the next payment date (end of the paid period).
            'expires_at'      => self::iso($end ? $end : $next),
            'payment_status'  => $status === 'active' ? 'paid' : ($status === 'pending' ? 'pending' : 'none'),
        ));
    }

    private static function init_woocommerce()
    {
        add_action('woocommerce_subscription_status_active', function ($s) { WPB_Dispatcher::dispatch('subscription.activated', WPB_Adapters::wcs_payload($s)); });
        add_action('woocommerce_subscription_renewal_payment_complete', function ($s) { WPB_Dispatcher::dispatch('subscription.renewed', WPB_Adapters::wcs_payload($s)); });
        add_action('woocommerce_subscription_status_pending-cancel', function ($s) { WPB_Dispatcher::dispatch('subscription.cancelled', WPB_Adapters::wcs_payload($s)); });
        add_action('woocommerce_subscription_status_cancelled', function ($s) { WPB_Dispatcher::dispatch('subscription.cancelled', WPB_Adapters::wcs_payload($s)); });
        add_action('woocommerce_subscription_status_expired', function ($s) { WPB_Dispatcher::dispatch('subscription.expired', WPB_Adapters::wcs_payload($s)); });
        add_action('woocommerce_subscription_status_on-hold', function ($s) { WPB_Dispatcher::dispatch('subscription.suspended', WPB_Adapters::wcs_payload($s)); });
        add_action('woocommerce_subscriptions_switch_completed', function ($order) {
            foreach (wcs_get_subscriptions_for_order($order, array('order_type' => 'switch')) as $s) {
                WPB_Dispatcher::dispatch('subscription.plan_changed', WPB_Adapters::wcs_payload($s));
            }
        });
        add_action('woocommerce_order_refunded', function ($order_id) {
            if (!function_exists('wcs_get_subscriptions_for_order')) {
                return;
            }
            foreach (wcs_get_subscriptions_for_order($order_id, array('order_type' => 'any')) as $s) {
                $p = WPB_Adapters::wcs_payload($s);
                $p['payment_status'] = 'refunded';
                WPB_Dispatcher::dispatch('payment.refunded', $p);
            }
        });
    }

    /** Current state of all WooCommerce subscriptions of a user (for the sync REST endpoint). */
    public static function wcs_list($user_id)
    {
        $out = array();
        foreach (wcs_get_users_subscriptions($user_id) as $s) {
            $p = self::wcs_payload($s);
            $p['updated_at'] = self::iso($s->get_date('date_modified') ? $s->get_date('date_modified') : $s->get_date('start'));
            $out[] = $p;
        }
        return $out;
    }

    /* ---------------- Paid Memberships Pro ---------------- */

    public static function pmpro_payload($user_id, $level_id, $status)
    {
        $level = function_exists('pmpro_getMembershipLevelForUser') ? pmpro_getMembershipLevelForUser($user_id) : null;
        $start = $level && !empty($level->startdate) ? gmdate('Y-m-d\TH:i:s\Z', (int) $level->startdate) : null;
        $end = $level && !empty($level->enddate) ? gmdate('Y-m-d\TH:i:s\Z', (int) $level->enddate) : null;
        return array_merge(self::user_fields($user_id), array(
            'subscription_id' => 'pmpro-' . (int) $user_id,
            'plan_id'         => (string) (int) $level_id,
            'status'          => $status,
            'start_date'      => $start,
            'expires_at'      => $end,
            'payment_status'  => $status === 'active' ? 'paid' : 'none',
        ));
    }

    private static function init_pmpro()
    {
        add_action('pmpro_after_change_membership_level', function ($level_id, $user_id, $cancel_level) {
            if ((int) $level_id > 0) {
                $type = $cancel_level ? 'subscription.plan_changed' : 'subscription.activated';
                WPB_Dispatcher::dispatch($type, WPB_Adapters::pmpro_payload($user_id, $level_id, 'active'));
            } else {
                WPB_Dispatcher::dispatch('subscription.cancelled', WPB_Adapters::pmpro_payload($user_id, $cancel_level ? $cancel_level : 0, 'cancelled'));
            }
        }, 10, 3);
        add_action('pmpro_subscription_payment_completed', function ($order) {
            WPB_Dispatcher::dispatch('subscription.renewed', WPB_Adapters::pmpro_payload($order->user_id, $order->membership_id, 'active'));
        });
        add_action('pmpro_membership_post_membership_expiry', function ($user_id, $level_id) {
            WPB_Dispatcher::dispatch('subscription.expired', WPB_Adapters::pmpro_payload($user_id, $level_id, 'expired'));
        }, 10, 2);
        add_action('pmpro_order_status_refunded', function ($order) {
            $p = WPB_Adapters::pmpro_payload($order->user_id, $order->membership_id, 'suspended');
            $p['payment_status'] = 'refunded';
            WPB_Dispatcher::dispatch('payment.refunded', $p);
        });
    }

    public static function pmpro_list($user_id)
    {
        $level = function_exists('pmpro_getMembershipLevelForUser') ? pmpro_getMembershipLevelForUser($user_id) : null;
        if (!$level) {
            return array();
        }
        $p = self::pmpro_payload($user_id, $level->id, 'active');
        $p['updated_at'] = gmdate('Y-m-d\TH:i:s\Z');
        return array($p);
    }
}
