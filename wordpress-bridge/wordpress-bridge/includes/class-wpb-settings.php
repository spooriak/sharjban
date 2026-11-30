<?php
if (!defined('ABSPATH')) {
    exit;
}

/** Settings page: Settings → WordPress Bridge. Secrets may also be defined as constants in wp-config.php. */
class WPB_Settings
{
    public static function init()
    {
        add_action('admin_menu', array(__CLASS__, 'menu'));
        add_action('admin_init', array(__CLASS__, 'register'));
    }

    public static function get($key, $default = '')
    {
        $const = 'WPB_' . strtoupper($key);
        if (defined($const)) {
            return constant($const);
        }
        $opts = get_option(WPB_OPTION, array());
        return isset($opts[$key]) && $opts[$key] !== '' ? $opts[$key] : $default;
    }

    public static function app_url()
    {
        return untrailingslashit((string) self::get('app_url'));
    }

    public static function menu()
    {
        add_options_page('WordPress Bridge', 'WordPress Bridge', 'manage_options', 'wordpress-bridge', array(__CLASS__, 'render'));
    }

    public static function register()
    {
        register_setting('wpb_settings_group', WPB_OPTION, array('sanitize_callback' => array(__CLASS__, 'sanitize')));
    }

    public static function sanitize($input)
    {
        $out = array();
        $out['app_url'] = isset($input['app_url']) ? esc_url_raw(trim($input['app_url'])) : '';
        foreach (array('webhook_secret', 'sso_secret', 'api_secret', 'plan_source', 'button_label') as $k) {
            $out[$k] = isset($input[$k]) ? sanitize_text_field(trim($input[$k])) : '';
        }
        return $out;
    }

    public static function render()
    {
        if (!current_user_can('manage_options')) {
            return;
        }
        $opts = get_option(WPB_OPTION, array());
        $detected = WPB_Adapters::detected();
        ?>
        <div class="wrap" dir="rtl">
            <h1>WordPress Bridge</h1>
            <p>اتصال امن وردپرس به سامانه مدیریت مالی ساختمان. افزونه اشتراک شناسایی‌شده: <strong><?php echo esc_html($detected ? implode('، ', $detected) : 'هیچ‌کدام (از هوک عمومی wpb_subscription_event استفاده کنید)'); ?></strong></p>
            <form method="post" action="options.php">
                <?php settings_fields('wpb_settings_group'); ?>
                <table class="form-table" role="presentation">
                    <tr><th scope="row"><label for="wpb_app_url">آدرس اپلیکیشن (APP_URL)</label></th>
                        <td><input id="wpb_app_url" class="regular-text ltr" type="url" name="<?php echo esc_attr(WPB_OPTION); ?>[app_url]" value="<?php echo esc_attr(isset($opts['app_url']) ? $opts['app_url'] : ''); ?>" placeholder="https://my.example.com" /></td></tr>
                    <?php foreach (array('webhook_secret' => 'کلید امضای وب‌هوک (WORDPRESS_WEBHOOK_SECRET)', 'sso_secret' => 'کلید ورود یکپارچه (WORDPRESS_SSO_SECRET)', 'api_secret' => 'کلید API همگام‌سازی (WORDPRESS_API_SECRET)') as $k => $label) : ?>
                        <tr><th scope="row"><label for="wpb_<?php echo esc_attr($k); ?>"><?php echo esc_html($label); ?></label></th>
                            <td><input id="wpb_<?php echo esc_attr($k); ?>" class="regular-text ltr" type="password" autocomplete="new-password" name="<?php echo esc_attr(WPB_OPTION); ?>[<?php echo esc_attr($k); ?>]" value="<?php echo esc_attr(isset($opts[$k]) ? $opts[$k] : ''); ?>" />
                            <?php if (defined('WPB_' . strtoupper($k))) : ?><p class="description">در wp-config.php تعریف شده است.</p><?php endif; ?></td></tr>
                    <?php endforeach; ?>
                    <tr><th scope="row"><label for="wpb_button_label">متن دکمه ورود</label></th>
                        <td><input id="wpb_button_label" class="regular-text" type="text" name="<?php echo esc_attr(WPB_OPTION); ?>[button_label]" value="<?php echo esc_attr(isset($opts['button_label']) ? $opts['button_label'] : ''); ?>" placeholder="ورود به سامانه مدیریت ساختمان" /></td></tr>
                </table>
                <?php submit_button(); ?>
            </form>
            <h2>لینک ورود یکپارچه</h2>
            <p>از شورت‌کد <code>[wp_bridge_login_button]</code> یا لینک <code><?php echo esc_html(home_url('/?wp-bridge-sso=1')); ?></code> استفاده کنید.</p>
            <h2>آخرین رویدادها</h2>
            <?php WPB_Logger::render_table(); ?>
        </div>
        <?php
    }
}
