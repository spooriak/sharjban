<?php
/**
 * قالب شارژبان — نقطه شروع.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

define( 'SHARJBAN_VERSION', '1.0.0' );
define( 'SHARJBAN_DIR', get_template_directory() );
define( 'SHARJBAN_URI', get_template_directory_uri() );

require SHARJBAN_DIR . '/inc/helpers.php';
require SHARJBAN_DIR . '/inc/ui.php';
require SHARJBAN_DIR . '/inc/jalali.php';
require SHARJBAN_DIR . '/inc/setup.php';
require SHARJBAN_DIR . '/inc/customizer.php';
require SHARJBAN_DIR . '/inc/template-tags.php';
require SHARJBAN_DIR . '/inc/leads.php';
require SHARJBAN_DIR . '/inc/commerce/settings.php';
require SHARJBAN_DIR . '/inc/commerce/mail.php';
require SHARJBAN_DIR . '/inc/commerce/sms.php';
require SHARJBAN_DIR . '/inc/commerce/auth.php';
require SHARJBAN_DIR . '/inc/commerce/gateways.php';
require SHARJBAN_DIR . '/inc/commerce/orders.php';
require SHARJBAN_DIR . '/inc/commerce/admin.php';
require SHARJBAN_DIR . '/inc/blocks.php';
require SHARJBAN_DIR . '/inc/layouts.php';
require SHARJBAN_DIR . '/inc/layouts-more.php';
require SHARJBAN_DIR . '/inc/installer.php';
