<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Adapter for the «شارژبان» theme's built-in commerce (post types sharjban_order / sharjban_sub).
 * - sharjban_order_paid (after a successful payment)  → subscription.activated (first time) / subscription.renewed
 * - admin "extend days" on a subscription              → subscription.plan_changed (current state)
 * - subscription moved to trash / restored             → subscription.suspended / subscription.plan_changed
 * Expiry needs no event: the application enforces `expires_at` itself.
 */
class WPB_Adapter_Sharjban
{
    const SENT_META = '_wpb_sent';

    public static function detected()
    {
        return function_exists('sharjban_fulfill_order') || function_exists('sharjban_sub_data');
    }

    public static function init()
    {
        add_action('sharjban_order_paid', array(__CLASS__, 'on_paid'), 20, 2);
        add_action('save_post_sharjban_sub', array(__CLASS__, 'on_admin_save'), 20, 1);
        add_action('wp_trash_post', array(__CLASS__, 'on_trash'));
        add_action('untrashed_post', array(__CLASS__, 'on_untrash'));
    }

    private static function iso($ts)
    {
        $ts = (int) $ts;
        return $ts > 0 ? gmdate('Y-m-d\TH:i:s\Z', $ts) : null;
    }

    /** Current state of a theme subscription as a bridge payload. */
    public static function payload($sub_id, $status = null)
    {
        $m = static function ($k) use ($sub_id) {
            return get_post_meta($sub_id, '_' . $k, true);
        };
        $user_id = (int) $m('user_id');
        if (!$user_id) {
            $user_id = (int) get_post_field('post_author', $sub_id);
        }
        $user = get_userdata($user_id);
        $ends = (int) $m('ends_at');
        $units = (int) $m('units');
        $name = (string) $m('customer');
        // Commercial plans: plan key prefixed "commercial-" (e.g. commercial-basic) or meta _building_kind.
        $kind = strtolower((string) $m('building_kind'));
        return array(
            'wp_user_id'      => $user_id,
            'email'           => $user ? $user->user_email : null,
            'display_name'    => $name !== '' ? $name : ($user ? $user->display_name : null),
            'mobile'          => (string) $m('mobile'),
            'subscription_id' => 'sjb-' . (int) $sub_id,
            'plan_id'         => (string) ($m('plan') ? $m('plan') : 'free'),
            'plan_name'       => (string) $m('plan_name'),
            'status'          => $status ? $status : ($ends > time() ? 'active' : 'expired'),
            'start_date'      => self::iso($m('starts_at')),
            'expires_at'      => self::iso($ends),
            'payment_status'  => 'paid',
            'building_name'   => (string) $m('building'),
            'units'           => $units > 0 ? $units : null,
            'building_kind'   => in_array($kind, array('residential', 'commercial'), true) ? $kind : null,
        );
    }

    public static function on_paid($order_id, $sub_id)
    {
        if (!$sub_id || get_post_type($sub_id) !== 'sharjban_sub') {
            return;
        }
        $first = !get_post_meta($sub_id, self::SENT_META, true);
        WPB_Dispatcher::dispatch($first ? 'subscription.activated' : 'subscription.renewed', self::payload($sub_id, 'active'));
        update_post_meta($sub_id, self::SENT_META, time());
    }

    public static function on_admin_save($post_id)
    {
        if (wp_is_post_revision($post_id) || (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) || !is_admin()) {
            return;
        }
        if (!get_post_meta($post_id, self::SENT_META, true) || get_post_status($post_id) === 'trash') {
            return;
        }
        WPB_Dispatcher::dispatch('subscription.plan_changed', self::payload($post_id));
    }

    public static function on_trash($post_id)
    {
        if (get_post_type($post_id) === 'sharjban_sub' && get_post_meta($post_id, self::SENT_META, true)) {
            WPB_Dispatcher::dispatch('subscription.suspended', self::payload($post_id, 'suspended'));
        }
    }

    public static function on_untrash($post_id)
    {
        if (get_post_type($post_id) === 'sharjban_sub' && get_post_meta($post_id, self::SENT_META, true)) {
            WPB_Dispatcher::dispatch('subscription.plan_changed', self::payload($post_id));
        }
    }

    /** All theme subscriptions of a user (for the signed sync endpoint). */
    public static function list_for_user($user_id)
    {
        $posts = get_posts(array(
            'post_type'   => 'sharjban_sub',
            'post_status' => array('publish', 'trash'),
            'numberposts' => 100,
            'meta_query'  => array(array('key' => '_user_id', 'value' => (int) $user_id)), // phpcs:ignore WordPress.DB.SlowDBQuery
        ));
        $out = array();
        foreach ($posts as $p) {
            $item = self::payload($p->ID, $p->post_status === 'trash' ? 'suspended' : null);
            $item['updated_at'] = gmdate('Y-m-d\TH:i:s\Z', strtotime($p->post_modified_gmt . ' UTC'));
            $out[] = $item;
        }
        return $out;
    }
}
