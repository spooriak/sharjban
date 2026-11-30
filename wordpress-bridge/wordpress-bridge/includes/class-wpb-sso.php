<?php
if (!defined('ABSPATH')) {
    exit;
}

/**
 * Single sign-on: a logged-in WordPress user opens /?wp-bridge-sso=1. WordPress asks the application
 * (server-to-server, HMAC signed) for a single-use token and renders an auto-submitting POST form to the
 * application's callback. The token never appears in a URL. WordPress cookies are never shared.
 */
class WPB_SSO
{
    public static function init()
    {
        add_action('template_redirect', array(__CLASS__, 'maybe_start'));
        add_shortcode('wp_bridge_login_button', array(__CLASS__, 'shortcode'));
    }

    public static function shortcode($atts)
    {
        $label = WPB_Settings::get('button_label', 'ورود به سامانه مدیریت ساختمان');
        return '<a class="button wpb-login-button" href="' . esc_url(home_url('/?wp-bridge-sso=1')) . '">' . esc_html($label) . '</a>';
    }

    public static function maybe_start()
    {
        if (!isset($_GET['wp-bridge-sso'])) {
            return;
        }
        nocache_headers();
        if (!is_user_logged_in()) {
            $back = home_url('/?wp-bridge-sso=1');
            // Sites using the Sharjban theme log customers in with mobile + SMS code on their own page.
            $login = function_exists('sharjban_link')
                ? add_query_arg('redirect_to', rawurlencode($back), sharjban_link('auth'))
                : wp_login_url($back);
            wp_safe_redirect($login);
            exit;
        }
        $user = wp_get_current_user();
        $app = WPB_Settings::app_url();
        $secret = (string) WPB_Settings::get('sso_secret');
        if (!$app || strlen($secret) < 16) {
            wp_die('WordPress Bridge پیکربندی نشده است.', 'WordPress Bridge', array('response' => 503));
        }
        $redirect = isset($_GET['redirect']) ? sanitize_text_field(wp_unslash($_GET['redirect'])) : null;
        $body = wp_json_encode(array(
            'wp_user_id'   => (int) $user->ID,
            'email'        => $user->user_email,
            'display_name' => $user->display_name,
            'redirect'     => ($redirect && strpos($redirect, '/') === 0 && strpos($redirect, '//') !== 0) ? $redirect : null,
        ));
        $res = wp_remote_post($app . '/api/integrations/wordpress/sso/token', array(
            'timeout' => 10,
            'headers' => WPB_Signer::headers($secret, $body),
            'body'    => $body,
        ));
        $code = is_wp_error($res) ? 0 : (int) wp_remote_retrieve_response_code($res);
        $data = $code === 200 ? json_decode(wp_remote_retrieve_body($res), true) : null;
        if (!$data || empty($data['token']) || empty($data['callback_url'])) {
            wp_die('ارتباط با سامانه مدیریت ساختمان برقرار نشد. لطفاً دوباره تلاش کنید.', 'WordPress Bridge', array('response' => 502));
        }
        // Only POST to the configured application origin.
        if (strpos($data['callback_url'], $app . '/') !== 0) {
            wp_die('Invalid callback.', 'WordPress Bridge', array('response' => 502));
        }
        header('Referrer-Policy: no-referrer');
        header('Content-Type: text/html; charset=utf-8');
        ?><!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>در حال ورود…</title></head>
<body style="font-family:Tahoma,sans-serif;text-align:center;padding-top:15vh">
<form id="wpb-sso" method="post" action="<?php echo esc_url($data['callback_url']); ?>">
<input type="hidden" name="token" value="<?php echo esc_attr($data['token']); ?>">
<p>در حال انتقال به سامانه مدیریت ساختمان…</p>
<noscript><button type="submit">ادامه</button></noscript>
</form>
<script>document.getElementById('wpb-sso').submit();</script>
</body></html><?php
        exit;
    }
}
