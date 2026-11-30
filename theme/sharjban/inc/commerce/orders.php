<?php
/**
 * سفارش‌ها، اشتراک‌ها، پرداخت و تمدید.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	static function () {
		$common = array(
			'public'          => false,
			'show_ui'         => true,
			'show_in_menu'    => 'sharjban',
			'supports'        => array( 'title' ),
			'capability_type' => 'post',
			'capabilities'    => array( 'create_posts' => 'do_not_allow' ),
			'map_meta_cap'    => true,
		);
		register_post_type(
			'sharjban_order',
			$common + array(
				'labels' => array(
					'name'          => 'سفارش‌ها و پرداخت‌ها',
					'singular_name' => 'سفارش',
					'menu_name'     => 'سفارش‌ها',
					'all_items'     => 'سفارش‌ها و پرداخت‌ها',
					'edit_item'     => 'جزئیات سفارش',
					'search_items'  => 'جستجوی سفارش',
					'not_found'     => 'هنوز سفارشی ثبت نشده است.',
				),
			)
		);
		register_post_type(
			'sharjban_sub',
			$common + array(
				'labels' => array(
					'name'          => 'اشتراک‌ها',
					'singular_name' => 'اشتراک',
					'menu_name'     => 'اشتراک‌ها',
					'all_items'     => 'اشتراک‌ها',
					'edit_item'     => 'جزئیات اشتراک',
					'search_items'  => 'جستجوی اشتراک',
					'not_found'     => 'هنوز اشتراکی فعال نشده است.',
				),
			)
		);
	}
);

/**
 * وضعیت‌های سفارش.
 */
function sharjban_order_statuses() {
	return array(
		'pending'   => 'در انتظار پرداخت',
		'paid'      => 'پرداخت‌شده',
		'failed'    => 'ناموفق',
	);
}

/**
 * داده خوانای یک سفارش.
 */
function sharjban_order_data( $order_id ) {
	$m = static fn( $k ) => get_post_meta( $order_id, '_' . $k, true );
	return array(
		'id'        => (int) $order_id,
		'status'    => $m( 'status' ),
		'status_fa' => isset( sharjban_order_statuses()[ $m( 'status' ) ] ) ? sharjban_order_statuses()[ $m( 'status' ) ] : $m( 'status' ),
		'plan'      => $m( 'plan' ),
		'plan_name' => $m( 'plan_name' ),
		'building'  => $m( 'building' ),
		'units'     => (int) $m( 'units' ),
		'months'    => (int) $m( 'months' ),
		'subtotal'  => (int) $m( 'subtotal' ),
		'discount'  => (int) $m( 'discount_amount' ),
		'vat'       => (int) $m( 'vat' ),
		'total'     => (int) $m( 'total' ),
		'ref'       => $m( 'ref' ),
		'card'      => $m( 'card' ),
		'gateway'   => $m( 'gateway' ),
		'date'      => sharjban_jdate( get_post_time( 'U', true, $order_id ) ),
		'paid_at'   => $m( 'paid_at' ) ? sharjban_jdate( (int) $m( 'paid_at' ) ) : '',
	);
}

/**
 * داده خوانای یک اشتراک.
 */
function sharjban_sub_data( $sub_id ) {
	$m    = static fn( $k ) => get_post_meta( $sub_id, '_' . $k, true );
	$ends = (int) $m( 'ends_at' );
	$days = (int) ceil( ( $ends - time() ) / DAY_IN_SECONDS );
	$active = $ends > time();
	return array(
		'id'        => (int) $sub_id,
		'building'  => $m( 'building' ),
		'plan'      => $m( 'plan' ),
		'plan_name' => $m( 'plan_name' ),
		'units'     => (int) $m( 'units' ),
		'starts'    => sharjban_jdate( (int) $m( 'starts_at' ) ),
		'ends'      => sharjban_jdate( $ends ),
		'days_left' => max( 0, $days ),
		'active'    => $active,
		'status_fa' => $active ? 'فعال' : 'منقضی',
	);
}

add_action(
	'rest_api_init',
	static function () {
		register_rest_route( 'sharjban/v1', '/checkout', array( 'methods' => 'POST', 'permission_callback' => static fn() => is_user_logged_in(), 'callback' => 'sharjban_rest_checkout' ) );
		register_rest_route( 'sharjban/v1', '/quote', array( 'methods' => 'GET', 'permission_callback' => '__return_true', 'callback' => static fn( $r ) => rest_ensure_response( sharjban_quote( sanitize_key( $r['plan'] ), (int) $r['units'], (int) $r['months'] ) ) ) );
		register_rest_route( 'sharjban/v1', '/app/subscription', array( 'methods' => 'GET', 'permission_callback' => 'sharjban_app_api_permission', 'callback' => 'sharjban_rest_app_subscription' ) );
	}
);

/**
 * ثبت سفارش و انتقال به درگاه.
 */
function sharjban_rest_checkout( WP_REST_Request $req ) {
	$quote = sharjban_quote( sanitize_key( (string) $req['plan'] ), (int) $req['units'], (int) $req['months'] );
	if ( is_wp_error( $quote ) ) {
		$quote->add_data( array( 'status' => 400 ) );
		return $quote;
	}
	$building = sanitize_text_field( (string) $req['building'] );
	if ( mb_strlen( $building ) < 2 ) {
		return new WP_Error( 'sharjban_building', __( 'نام ساختمان را وارد کنید.', 'sharjban' ), array( 'status' => 400 ) );
	}
	$user = wp_get_current_user();
	$name = sanitize_text_field( (string) $req['name'] );
	if ( $name ) {
		sharjban_set_user_name( $user->ID, $name );
	}
	if ( ! sharjban_rate_limit( 'checkout_' . $user->ID, 10, HOUR_IN_SECONDS ) ) {
		return new WP_Error( 'sharjban_rate', __( 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', 'sharjban' ), array( 'status' => 429 ) );
	}

	$order_id = wp_insert_post( array( 'post_type' => 'sharjban_order', 'post_status' => 'publish', 'post_title' => 'سفارش', 'post_author' => $user->ID ), true );
	if ( is_wp_error( $order_id ) ) {
		return new WP_Error( 'sharjban_order', __( 'ثبت سفارش انجام نشد.', 'sharjban' ), array( 'status' => 500 ) );
	}
	wp_update_post( array( 'ID' => $order_id, 'post_title' => sprintf( 'سفارش #%d — %s', $order_id, $building ) ) );
	$meta = array(
		'status'          => 'pending',
		'user_id'         => $user->ID,
		'mobile'          => get_user_meta( $user->ID, 'sharjban_mobile', true ),
		'customer'        => sharjban_user_public( $user )['name'],
		'building'        => $building,
		'city'            => sanitize_text_field( (string) $req['city'] ),
		'order_key'       => wp_generate_password( 20, false ),
	);
	foreach ( $quote as $k => $v ) {
		$meta[ $k ] = $v;
	}
	foreach ( $meta as $k => $v ) {
		update_post_meta( $order_id, '_' . $k, $v );
	}

	$redirect = sharjban_gateway_request( $order_id );
	if ( is_wp_error( $redirect ) ) {
		update_post_meta( $order_id, '_status', 'failed' );
		update_post_meta( $order_id, '_note', $redirect->get_error_message() );
		return new WP_Error( 'sharjban_gateway', __( 'اتصال به درگاه پرداخت انجام نشد. لطفاً دوباره تلاش کنید.', 'sharjban' ), array( 'status' => 502 ) );
	}
	return rest_ensure_response( array( 'ok' => true, 'order' => $order_id, 'redirect' => $redirect ) );
}

// بازگشت از درگاه و صفحه درگاه آزمایشی
add_action(
	'template_redirect',
	static function () {
		if ( empty( $_GET['sharjban_pay'] ) || empty( $_GET['sb_order'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			return;
		}
		$order_id = absint( $_GET['sb_order'] ); // phpcs:ignore WordPress.Security.NonceVerification
		$key      = isset( $_GET['key'] ) ? sanitize_text_field( wp_unslash( $_GET['key'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
		if ( 'sharjban_order' !== get_post_type( $order_id ) || ! hash_equals( (string) get_post_meta( $order_id, '_order_key', true ), $key ) ) {
			wp_die( esc_html__( 'سفارش نامعتبر است.', 'sharjban' ), '', array( 'response' => 400 ) );
		}
		if ( 'test' === $_GET['sharjban_pay'] && 'test' === get_post_meta( $order_id, '_gateway', true ) ) { // phpcs:ignore WordPress.Security.NonceVerification
			sharjban_render_test_gateway( $order_id );
			exit;
		}
		if ( 'callback' === $_GET['sharjban_pay'] ) { // phpcs:ignore WordPress.Security.NonceVerification
			if ( 'paid' !== get_post_meta( $order_id, '_status', true ) ) {
				$result = sharjban_gateway_verify( $order_id, wp_unslash( $_REQUEST ) ); // phpcs:ignore WordPress.Security.NonceVerification
				if ( $result['ok'] ) {
					sharjban_fulfill_order( $order_id, $result );
				} else {
					update_post_meta( $order_id, '_status', 'failed' );
					update_post_meta( $order_id, '_note', $result['message'] );
				}
			}
			$ok = 'paid' === get_post_meta( $order_id, '_status', true );
			wp_safe_redirect( add_query_arg( array( 'sb_order' => $order_id, 'result' => $ok ? 'success' : 'failed' ), sharjban_link( 'account' ) ) );
			exit;
		}
	}
);

/**
 * پس از پرداخت موفق: ثبت پرداخت، فعال/تمدید اشتراک، اطلاع‌رسانی.
 */
function sharjban_fulfill_order( $order_id, $result ) {
	if ( 'paid' === get_post_meta( $order_id, '_status', true ) ) {
		return;
	}
	update_post_meta( $order_id, '_status', 'paid' );
	update_post_meta( $order_id, '_paid_at', time() );
	update_post_meta( $order_id, '_ref', $result['ref'] );
	update_post_meta( $order_id, '_card', isset( $result['card'] ) ? $result['card'] : '' );

	$o       = sharjban_order_data( $order_id );
	$user_id = (int) get_post_meta( $order_id, '_user_id', true );

	// اشتراک همان ساختمان کاربر تمدید می‌شود؛ وگرنه اشتراک تازه ساخته می‌شود
	$existing = get_posts(
		array(
			'post_type'   => 'sharjban_sub',
			'numberposts' => 1,
			'meta_query'  => array( // phpcs:ignore WordPress.DB.SlowDBQuery
				array( 'key' => '_user_id', 'value' => $user_id ),
				array( 'key' => '_building', 'value' => $o['building'] ),
			),
		)
	);
	$sub_id = $existing ? $existing[0]->ID : wp_insert_post( array( 'post_type' => 'sharjban_sub', 'post_status' => 'publish', 'post_title' => $o['building'], 'post_author' => $user_id ) );
	$now    = time();
	$from   = max( $now, (int) get_post_meta( $sub_id, '_ends_at', true ) );
	$ends   = strtotime( '+' . $o['months'] . ' months', $from );
	if ( ! $existing ) {
		update_post_meta( $sub_id, '_starts_at', $now );
	}
	foreach ( array(
		'user_id'   => $user_id,
		'mobile'    => get_post_meta( $order_id, '_mobile', true ),
		'customer'  => get_post_meta( $order_id, '_customer', true ),
		'building'  => $o['building'],
		'plan'      => $o['plan'],
		'plan_name' => $o['plan_name'],
		'units'     => $o['units'],
		'ends_at'   => $ends,
		'last_order' => $order_id,
		'reminded'  => '',
	) as $k => $v ) {
		update_post_meta( $sub_id, '_' . $k, $v );
	}
	wp_update_post( array( 'ID' => $sub_id, 'post_title' => $o['building'] . ' — ' . $o['plan_name'] ) );
	update_post_meta( $order_id, '_subscription', $sub_id );

	// اطلاع‌رسانی
	$name = get_post_meta( $order_id, '_customer', true );
	sharjban_send_sms( get_post_meta( $order_id, '_mobile', true ), 'paid', array( 'name' => $name ? $name : 'کاربر', 'plan' => $o['plan_name'], 'expire' => sharjban_jdate( $ends ) ) );
	$user = get_user_by( 'id', $user_id );
	$rows = array(
		array( 'پلن', $o['plan_name'] ),
		array( 'ساختمان', $o['building'] ),
		array( 'تعداد واحد', sharjban_fa_digits( $o['units'] ) ),
		array( 'مدت', sharjban_fa_digits( $o['months'] ) . ' ماه' ),
		array( 'مبلغ پرداختی', sharjban_toman( $o['total'] ) ),
		array( 'کد پیگیری', $result['ref'] ),
		array( 'اعتبار تا', sharjban_jdate( $ends ) ),
	);
	if ( $user && is_email( $user->user_email ) && false === strpos( $user->user_email, '@' . wp_parse_url( home_url(), PHP_URL_HOST ) . '.invalid' ) ) {
		sharjban_mail( $user->user_email, 'پرداخت شما با موفقیت انجام شد', 'اشتراک شما فعال شد', $rows, array( 'مشاهده حساب کاربری', sharjban_link( 'account' ) ) );
	}
	sharjban_mail( sharjban_admin_email(), sprintf( 'خرید اشتراک جدید: %s', $o['building'] ), 'خرید اشتراک جدید', array_merge( array( array( 'مشتری', $name . ' — ' . get_post_meta( $order_id, '_mobile', true ) ) ), $rows ), array( 'مشاهده در پیشخوان', admin_url( 'post.php?post=' . $order_id . '&action=edit' ) ) );

	do_action( 'sharjban_order_paid', $order_id, $sub_id );
}

/**
 * داده‌های صفحه حساب کاربری.
 */
function sharjban_account_props() {
	$user = wp_get_current_user();
	if ( ! $user->ID ) {
		return array( 'user' => null );
	}
	$subs   = get_posts( array( 'post_type' => 'sharjban_sub', 'numberposts' => 50, 'author' => $user->ID ) );
	$orders = get_posts( array( 'post_type' => 'sharjban_order', 'numberposts' => 50, 'author' => $user->ID ) );
	return array(
		'user'          => sharjban_user_public( $user ),
		'email'         => false !== strpos( $user->user_email, '.invalid' ) ? '' : $user->user_email,
		'subscriptions' => array_map( static fn( $p ) => sharjban_sub_data( $p->ID ), $subs ),
		'orders'        => array_map( static fn( $p ) => sharjban_order_data( $p->ID ), $orders ),
		'logoutUrl'     => wp_nonce_url( add_query_arg( 'sharjban_logout', 1, home_url( '/' ) ), 'sharjban_logout' ),
		'appUrl'        => sharjban_setting( 'app_url' ),
		'isAdmin'       => current_user_can( 'manage_options' ),
		'adminUrl'      => admin_url( 'admin.php?page=sharjban' ),
	);
}

// بررسی روزانه: انقضای اشتراک‌ها و یادآوری تمدید
add_action(
	'init',
	static function () {
		if ( ! wp_next_scheduled( 'sharjban_daily' ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', 'sharjban_daily' );
		}
	}
);
add_action(
	'sharjban_daily',
	static function () {
		$subs = get_posts(
			array(
				'post_type'   => 'sharjban_sub',
				'numberposts' => 200,
				'meta_query'  => array( // phpcs:ignore WordPress.DB.SlowDBQuery
					array( 'key' => '_ends_at', 'value' => array( time(), time() + 7 * DAY_IN_SECONDS ), 'compare' => 'BETWEEN', 'type' => 'NUMERIC' ),
					array( 'key' => '_reminded', 'value' => '' ),
				),
			)
		);
		foreach ( $subs as $s ) {
			$d = sharjban_sub_data( $s->ID );
			sharjban_send_sms( get_post_meta( $s->ID, '_mobile', true ), 'reminder', array( 'name' => get_post_meta( $s->ID, '_customer', true ) ?: 'کاربر', 'expire' => $d['ends'] ) );
			update_post_meta( $s->ID, '_reminded', time() );
		}
	}
);

/**
 * دسترسی API اپلیکیشن (برای اتصال سامانه اصلی شارژبان به وضعیت اشتراک‌ها).
 */
function sharjban_app_api_permission( WP_REST_Request $req ) {
	$key = (string) $req->get_header( 'x-sharjban-key' );
	return $key && hash_equals( (string) sharjban_setting( 'api_key' ), $key );
}

/**
 * وضعیت اشتراک یک شماره موبایل.
 */
function sharjban_rest_app_subscription( WP_REST_Request $req ) {
	$mobile = sharjban_normalize_mobile( $req['mobile'] );
	$subs   = $mobile ? get_posts( array( 'post_type' => 'sharjban_sub', 'numberposts' => 50, 'meta_key' => '_mobile', 'meta_value' => $mobile ) ) : array(); // phpcs:ignore WordPress.DB.SlowDBQuery
	return rest_ensure_response(
		array(
			'mobile'        => $mobile,
			'subscriptions' => array_map(
				static function ( $p ) {
					return array(
						'building'   => get_post_meta( $p->ID, '_building', true ),
						'plan'       => get_post_meta( $p->ID, '_plan', true ),
						'units'      => (int) get_post_meta( $p->ID, '_units', true ),
						'expires_at' => gmdate( 'c', (int) get_post_meta( $p->ID, '_ends_at', true ) ),
						'active'     => (int) get_post_meta( $p->ID, '_ends_at', true ) > time(),
					);
				},
				$subs
			),
		)
	);
}

// صفحات خرید و حساب کاربری: بدون کش و بدون ایندکس در موتورهای جستجو
add_action(
	'template_redirect',
	static function () {
		if ( ! is_page() ) {
			return;
		}
		$key = get_post_meta( get_queried_object_id(), '_sharjban_page_key', true );
		if ( in_array( $key, array( 'checkout', 'account', 'auth' ), true ) ) {
			nocache_headers();
			if ( ! defined( 'DONOTCACHEPAGE' ) ) {
				define( 'DONOTCACHEPAGE', true );
			}
			add_filter( 'wp_robots', static fn( $r ) => array_merge( $r, array( 'noindex' => true, 'nofollow' => true ) ) );
		}
	}
);
