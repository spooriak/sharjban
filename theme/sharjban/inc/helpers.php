<?php
/**
 * توابع کمکی: خواندن تکه‌های HTML ساخته‌شده با React و جایگذاری لینک‌ها و تنظیمات.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

/**
 * فهرست صفحات قالب (از parts/pages.json که هنگام ساخت تولید می‌شود).
 */
function sharjban_pages() {
	static $pages = null;
	if ( null === $pages ) {
		$file  = SHARJBAN_DIR . '/parts/pages.json';
		$pages = array();
		if ( file_exists( $file ) ) {
			foreach ( (array) json_decode( file_get_contents( $file ), true ) as $page ) { // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
				$pages[ $page['key'] ] = $page;
			}
		}
		// صفحات فروش و حساب کاربری (فقط در نسخه وردپرس)
		$pages['checkout'] = array( 'key' => 'checkout', 'name' => 'تکمیل خرید اشتراک', 'slug' => 'checkout', 'title' => 'تکمیل خرید اشتراک | شارژبان', 'description' => 'انتخاب پلن، تعداد واحد و دوره اشتراک و پرداخت آنلاین.' );
		$pages['account']  = array( 'key' => 'account', 'name' => 'حساب کاربری', 'slug' => 'account', 'title' => 'حساب کاربری | شارژبان', 'description' => 'مدیریت اشتراک‌ها، پرداخت‌ها و اطلاعات حساب.' );
	}
	return $pages;
}

/**
 * شناسه برگه وردپرس مربوط به هر کلید صفحه.
 */
function sharjban_page_id( $key ) {
	$map = get_option( 'sharjban_page_ids', array() );
	if ( ! empty( $map[ $key ] ) && 'publish' === get_post_status( $map[ $key ] ) ) {
		return (int) $map[ $key ];
	}
	return 0;
}

/**
 * آدرس هر صفحه بر اساس کلید.
 */
function sharjban_link( $key ) {
	if ( 'home' === $key ) {
		return home_url( '/' );
	}
	if ( 'blog' === $key ) {
		$blog = (int) get_option( 'page_for_posts' );
		return $blog ? get_permalink( $blog ) : home_url( '/blog/' );
	}
	$id = sharjban_page_id( $key );
	if ( $id ) {
		return get_permalink( $id );
	}
	$pages = sharjban_pages();
	return isset( $pages[ $key ] ) ? home_url( '/' . $pages[ $key ]['slug'] . '/' ) : home_url( '/' );
}

/**
 * آدرس همه صفحات برای استفاده در جاوااسکریپت.
 */
function sharjban_links() {
	$links = array( 'blog' => sharjban_link( 'blog' ) );
	foreach ( array_keys( sharjban_pages() ) as $key ) {
		$links[ $key ] = sharjban_link( $key );
	}
	return $links;
}

/**
 * تبدیل ارقام به فارسی.
 */
function sharjban_fa_digits( $value ) {
	return strtr( (string) $value, array( '0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹' ) );
}

/**
 * تبدیل ارقام فارسی/عربی به لاتین.
 */
function sharjban_en_digits( $value ) {
	return strtr( (string) $value, array( '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9', '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9' ) );
}

/**
 * گزینه‌هایی که مقدارشان آدرس اینترنتی است.
 */
function sharjban_url_options() {
	return array( 'social_bale', 'social_telegram', 'social_instagram', 'social_linkedin', 'app_apk', 'app_bazaar', 'app_myket', 'app_pwa', 'login_url', 'signup_url' );
}

/**
 * مقادیر پیش‌فرض تنظیمات.
 */
function sharjban_option_defaults() {
	return array(
		'phone'            => '۰۲۱-۰۰۰۰۰۰۰۰',
		'email'            => 'info@sharjban.ir',
		'address'          => 'تهران — آدرس دفتر مرکزی شارژبان',
		'hours'            => 'شنبه تا چهارشنبه ۹:۰۰ تا ۱۷:۰۰',
		'social_bale'      => '#',
		'social_telegram'  => '#',
		'social_instagram' => '#',
		'social_linkedin'  => '#',
		'app_apk'          => '#',
		'app_bazaar'       => '#',
		'app_myket'        => '#',
		'app_pwa'          => '',
		'login_url'        => '',
		'signup_url'       => '',
		'lead_email'       => '',
	);
}

/**
 * خواندن یک تنظیم (از سفارشی‌ساز) با مقدار پیش‌فرض.
 */
function sharjban_opt( $name ) {
	$defaults = sharjban_option_defaults();
	$value    = get_theme_mod( 'sharjban_' . $name, isset( $defaults[ $name ] ) ? $defaults[ $name ] : '' );

	if ( 'phone_href' === $name ) {
		return preg_replace( '/[^0-9+]/', '', sharjban_en_digits( sharjban_opt( 'phone' ) ) );
	}
	if ( '' === $value ) {
		switch ( $name ) {
			case 'login_url':
				return sharjban_link( 'auth' );
			case 'signup_url':
				return sharjban_link( 'auth' ) . '#signup';
			case 'app_pwa':
				return sharjban_link( 'applications' ) . '#pwa';
		}
	}
	return $value;
}

/**
 * همه تنظیمات برای جاوااسکریپت.
 */
function sharjban_opts() {
	$out = array();
	foreach ( array_keys( sharjban_option_defaults() ) as $name ) {
		$value        = sharjban_opt( $name );
		$out[ $name ] = in_array( $name, sharjban_url_options(), true ) ? esc_url_raw( $value ) : $value;
	}
	$out['phone_href'] = sharjban_opt( 'phone_href' );
	unset( $out['lead_email'] );
	return $out;
}

/**
 * خواندن یک تکه HTML و جایگذاری توکن‌ها.
 *
 * توکن‌ها: {{link:key}} ، {{assets}} ، {{opt:name}} ، {{slot:name}}
 */
function sharjban_part( $name ) {
	$file = SHARJBAN_DIR . '/parts/' . sanitize_file_name( $name ) . '.html';
	if ( ! file_exists( $file ) ) {
		return '';
	}
	$html = file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents

	return preg_replace_callback(
		'/\{\{(?:(link|opt|slot):([a-z0-9_-]+)|(assets))\}\}/',
		static function ( $m ) {
			if ( ! empty( $m[3] ) ) {
				return esc_url( SHARJBAN_URI . '/assets' );
			}
			switch ( $m[1] ) {
				case 'link':
					return esc_url( sharjban_link( $m[2] ) );
				case 'opt':
					$value = sharjban_opt( $m[2] );
					return in_array( $m[2], sharjban_url_options(), true ) ? esc_url( $value ) : esc_attr( $value );
				case 'slot':
					return (string) apply_filters( 'sharjban_slot_' . str_replace( '-', '_', $m[2] ), '' );
			}
			return '';
		},
		$html
	);
}

/**
 * آیا برای این کلید، محتوای آماده وجود دارد؟
 */
function sharjban_has_part( $name ) {
	return file_exists( SHARJBAN_DIR . '/parts/' . sanitize_file_name( $name ) . '.html' );
}

/**
 * کلید صفحه فعلی (برای هدر و جاوااسکریپت).
 *
 * @return array{nav:string, page:string|null}
 */
function sharjban_current() {
	// صفحات سیستمی پرداخت (درگاه آزمایشی) روی آدرس اصلی سایت باز می‌شوند.
	if ( ! empty( $_GET['sharjban_pay'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Recommended
		return array( 'nav' => 'none', 'page' => null );
	}
	if ( is_front_page() && 'page' === get_option( 'show_on_front' ) ) {
		return array( 'nav' => 'home', 'page' => 'home' );
	}
	if ( is_page() ) {
		$key = get_post_meta( get_queried_object_id(), '_sharjban_page_key', true );
		if ( $key ) {
			return array( 'nav' => $key, 'page' => $key );
		}
		return array( 'nav' => 'none', 'page' => null );
	}
	if ( is_home() || is_singular( 'post' ) || is_archive() || is_search() ) {
		return array( 'nav' => 'blog', 'page' => null );
	}
	return array( 'nav' => 'none', 'page' => null );
}

/**
 * آیکون SVG.
 */
function sharjban_icon( $name, $class = 'h-4 w-4' ) {
	static $icons = null;
	if ( null === $icons ) {
		$file  = SHARJBAN_DIR . '/parts/icons.json';
		$icons = file_exists( $file ) ? (array) json_decode( file_get_contents( $file ), true ) : array(); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	}
	return isset( $icons[ $name ] ) ? str_replace( '__CLS__', esc_attr( $class ), $icons[ $name ] ) : '';
}
