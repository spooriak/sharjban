<?php
/**
 * صفحه اصلی.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

if ( 'page' !== get_option( 'show_on_front' ) ) {
	require __DIR__ . '/home.php';
	return;
}

require __DIR__ . '/page.php';
