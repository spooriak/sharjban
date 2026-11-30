<?php
/**
 * Plugin Name:       WordPress Bridge
 * Description:       Secure bridge between WordPress subscriptions and the Building Finance application: signed webhooks, subscription sync API and single sign-on.
 * Version:           1.4.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Building Finance
 * License:           GPL-2.0-or-later
 * Text Domain:       wordpress-bridge
 */

if (!defined('ABSPATH')) {
    exit;
}

define('WPB_VERSION', '1.4.0');
define('WPB_DIR', plugin_dir_path(__FILE__));
define('WPB_OPTION', 'wpb_settings');
define('WPB_QUEUE_OPTION', 'wpb_retry_queue');

require_once WPB_DIR . 'includes/class-wpb-settings.php';
require_once WPB_DIR . 'includes/class-wpb-signer.php';
require_once WPB_DIR . 'includes/class-wpb-logger.php';
require_once WPB_DIR . 'includes/class-wpb-dispatcher.php';
require_once WPB_DIR . 'includes/class-wpb-adapter-sharjban.php';
require_once WPB_DIR . 'includes/class-wpb-adapters.php';
require_once WPB_DIR . 'includes/class-wpb-rest.php';
require_once WPB_DIR . 'includes/class-wpb-sso.php';

register_activation_hook(__FILE__, function () {
    WPB_Logger::install();
    if (!wp_next_scheduled('wpb_retry_queue')) {
        wp_schedule_event(time() + 300, 'wpb_five_minutes', 'wpb_retry_queue');
    }
});

register_deactivation_hook(__FILE__, function () {
    wp_clear_scheduled_hook('wpb_retry_queue');
});

add_filter('cron_schedules', function ($schedules) {
    $schedules['wpb_five_minutes'] = array('interval' => 300, 'display' => 'Every 5 minutes (WordPress Bridge)');
    return $schedules;
});

add_action('plugins_loaded', function () {
    WPB_Settings::init();
    WPB_Adapters::init();
    WPB_Rest::init();
    WPB_SSO::init();
    add_action('wpb_retry_queue', array('WPB_Dispatcher', 'process_queue'));
});
