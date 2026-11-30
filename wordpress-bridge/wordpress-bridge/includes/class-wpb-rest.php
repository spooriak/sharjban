<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * GET /wp-json/wp-bridge/v1/subscriptions?wp_user_id=123  (signed by the application)
 * Signature payload: "GET /wp-bridge/v1/subscriptions?wp_user_id=123"
 */
class WPB_Rest
{
    public static function init()
    {
        add_action('rest_api_init', function () {
            register_rest_route('wp-bridge/v1', '/subscriptions', array(
                'methods'             => 'GET',
                'callback'            => array(__CLASS__, 'subscriptions'),
                'permission_callback' => array(__CLASS__, 'verify'),
                'args'                => array('wp_user_id' => array('required' => true, 'validate_callback' => function ($v) { return ctype_digit((string) $v); })),
            ));
        });
    }

    public static function verify(WP_REST_Request $request)
    {
        $payload = 'GET /wp-bridge/v1/subscriptions?wp_user_id=' . (int) $request->get_param('wp_user_id');
        $ok = WPB_Signer::verify((string) WPB_Settings::get('api_secret'), $request->get_header('x_wpb_timestamp'), $request->get_header('x_wpb_signature'), $payload);
        return $ok ? true : new WP_Error('wpb_forbidden', 'Invalid signature', array('status' => 401));
    }

    public static function subscriptions(WP_REST_Request $request)
    {
        $user_id = (int) $request->get_param('wp_user_id');
        $list = array();
        if (WPB_Adapter_Sharjban::detected()) {
            $list = array_merge($list, WPB_Adapter_Sharjban::list_for_user($user_id));
        }
        if (function_exists('wcs_get_users_subscriptions')) {
            $list = array_merge($list, WPB_Adapters::wcs_list($user_id));
        }
        if (defined('PMPRO_VERSION')) {
            $list = array_merge($list, WPB_Adapters::pmpro_list($user_id));
        }
        /** Allow custom subscription sources to contribute. */
        $list = apply_filters('wpb_user_subscriptions', $list, $user_id);
        $response = new WP_REST_Response(array('subscriptions' => array_values($list)));
        $response->header('Cache-Control', 'no-store');
        return $response;
    }
}
