<?php
/**
 * ورود و ثبت‌نام با شماره موبایل و کد یک‌بارمصرف (OTP).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

// نقش «مشتری شارژبان»
add_action(
	'init',
	static function () {
		if ( ! get_role( 'sharjban_customer' ) ) {
			add_role( 'sharjban_customer', 'مشتری شارژبان', array( 'read' => true ) );
		}
	}
);

/**
 * کاربر بر اساس موبایل.
 */
function sharjban_user_by_mobile( $mobile ) {
	$users = get_users( array( 'meta_key' => 'sharjban_mobile', 'meta_value' => $mobile, 'number' => 1 ) ); // phpcs:ignore WordPress.DB.SlowDBQuery
	if ( $users ) {
		return $users[0];
	}
	$user = get_user_by( 'login', $mobile );
	return $user ? $user : null;
}

/**
 * اطلاعات کاربر برای جاوااسکریپت.
 */
function sharjban_user_public( $user = null ) {
	$user = $user ? $user : wp_get_current_user();
	if ( ! $user || ! $user->ID ) {
		return null;
	}
	return array(
		'name'   => trim( $user->first_name . ' ' . $user->last_name ) ? trim( $user->first_name . ' ' . $user->last_name ) : ( $user->display_name !== $user->user_login ? $user->display_name : '' ),
		'mobile' => get_user_meta( $user->ID, 'sharjban_mobile', true ),
	);
}

add_action(
	'rest_api_init',
	static function () {
		register_rest_route( 'sharjban/v1', '/auth/otp', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'sharjban_rest_send_otp' ) );
		register_rest_route( 'sharjban/v1', '/auth/verify', array( 'methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => 'sharjban_rest_verify_otp' ) );
		register_rest_route(
			'sharjban/v1',
			'/me',
			array(
				'methods'             => 'POST',
				'permission_callback' => static fn() => is_user_logged_in(),
				'callback'            => 'sharjban_rest_update_me',
			)
		);
	}
);

/**
 * محدودیت تعداد درخواست.
 */
function sharjban_rate_limit( $key, $max, $window ) {
	$k     = 'sharjban_rl_' . md5( $key );
	$count = (int) get_transient( $k );
	if ( $count >= $max ) {
		return false;
	}
	set_transient( $k, $count + 1, $window );
	return true;
}

/**
 * IP کاربر.
 */
function sharjban_client_ip() {
	return isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '';
}

/**
 * ارسال کد ورود.
 */
function sharjban_rest_send_otp( WP_REST_Request $req ) {
	$mobile = sharjban_normalize_mobile( $req->get_param( 'mobile' ) );
	if ( ! $mobile ) {
		return new WP_Error( 'sharjban_mobile', __( 'شماره موبایل را درست وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).', 'sharjban' ), array( 'status' => 400 ) );
	}
	$last = (int) get_transient( 'sharjban_otp_last_' . md5( $mobile ) );
	if ( $last && time() - $last < 60 ) {
		return new WP_Error( 'sharjban_wait', sprintf( /* translators: %s seconds */ __( 'لطفاً %s ثانیه دیگر دوباره تلاش کنید.', 'sharjban' ), sharjban_fa_digits( 60 - ( time() - $last ) ) ), array( 'status' => 429 ) );
	}
	if ( ! sharjban_rate_limit( 'otp_m_' . $mobile, 6, HOUR_IN_SECONDS ) || ! sharjban_rate_limit( 'otp_ip_' . sharjban_client_ip(), 15, HOUR_IN_SECONDS ) ) {
		return new WP_Error( 'sharjban_rate', __( 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', 'sharjban' ), array( 'status' => 429 ) );
	}
	$code = (string) wp_rand( 10000, 99999 );
	set_transient( 'sharjban_otp_' . md5( $mobile ), array( 'hash' => wp_hash_password( $code ), 'tries' => 0 ), 3 * MINUTE_IN_SECONDS );
	set_transient( 'sharjban_otp_last_' . md5( $mobile ), time(), 3 * MINUTE_IN_SECONDS );

	$sent = sharjban_send_sms( $mobile, 'otp', array( 'code' => $code ) );
	$out  = array( 'ok' => true, 'expires' => 120 );
	if ( sharjban_test_mode() ) {
		$out['test_code'] = $code; // فقط در حالت آزمایشی، برای امکان تست بدون پنل پیامک
	} elseif ( ! $sent ) {
		return new WP_Error( 'sharjban_sms', __( 'ارسال پیامک انجام نشد. لطفاً بعداً تلاش کنید یا با پشتیبانی تماس بگیرید.', 'sharjban' ), array( 'status' => 500 ) );
	}
	return rest_ensure_response( $out );
}

/**
 * بررسی کد و ورود/ساخت حساب.
 */
function sharjban_rest_verify_otp( WP_REST_Request $req ) {
	$mobile = sharjban_normalize_mobile( $req->get_param( 'mobile' ) );
	$code   = preg_replace( '/\D/', '', sharjban_en_digits( (string) $req->get_param( 'code' ) ) );
	$key    = 'sharjban_otp_' . md5( $mobile );
	$data   = get_transient( $key );
	if ( ! $mobile || ! $data ) {
		return new WP_Error( 'sharjban_expired', __( 'کد منقضی شده است؛ دوباره درخواست کد بدهید.', 'sharjban' ), array( 'status' => 400 ) );
	}
	if ( $data['tries'] >= 5 ) {
		delete_transient( $key );
		return new WP_Error( 'sharjban_tries', __( 'تعداد تلاش‌ها بیش از حد مجاز است؛ دوباره درخواست کد بدهید.', 'sharjban' ), array( 'status' => 429 ) );
	}
	if ( ! wp_check_password( $code, $data['hash'] ) ) {
		$data['tries']++;
		set_transient( $key, $data, 3 * MINUTE_IN_SECONDS );
		return new WP_Error( 'sharjban_code', __( 'کد واردشده درست نیست.', 'sharjban' ), array( 'status' => 400 ) );
	}
	delete_transient( $key );

	$user   = sharjban_user_by_mobile( $mobile );
	$is_new = false;
	if ( ! $user ) {
		$id = wp_insert_user(
			array(
				'user_login'   => $mobile,
				'user_pass'    => wp_generate_password( 24 ),
				'display_name' => $mobile,
				'role'         => 'sharjban_customer',
			)
		);
		if ( is_wp_error( $id ) ) {
			return new WP_Error( 'sharjban_user', __( 'ساخت حساب انجام نشد.', 'sharjban' ), array( 'status' => 500 ) );
		}
		update_user_meta( $id, 'sharjban_mobile', $mobile );
		$user   = get_user_by( 'id', $id );
		$is_new = true;
	} elseif ( ! get_user_meta( $user->ID, 'sharjban_mobile', true ) ) {
		update_user_meta( $user->ID, 'sharjban_mobile', $mobile );
	}

	$name = sanitize_text_field( (string) $req->get_param( 'name' ) );
	if ( $name ) {
		sharjban_set_user_name( $user->ID, $name );
	}

	// ورود و ساخت nonce معتبر برای همین درخواست
	add_action(
		'set_logged_in_cookie',
		static function ( $cookie ) {
			$_COOKIE[ LOGGED_IN_COOKIE ] = $cookie;
		}
	);
	wp_set_current_user( $user->ID );
	wp_set_auth_cookie( $user->ID, true, is_ssl() );
	update_user_meta( $user->ID, 'sharjban_last_login', time() );

	if ( $is_new ) {
		do_action( 'sharjban_customer_registered', $user->ID );
	}
	$public = sharjban_user_public( get_user_by( 'id', $user->ID ) );
	return rest_ensure_response(
		array(
			'ok'        => true,
			'is_new'    => $is_new,
			'needs_name' => '' === $public['name'],
			'user'      => $public,
			'nonce'     => wp_create_nonce( 'wp_rest' ),
		)
	);
}

/**
 * ذخیره نام کاربر.
 */
function sharjban_set_user_name( $user_id, $name ) {
	$parts = preg_split( '/\s+/u', trim( $name ), 2 );
	wp_update_user(
		array(
			'ID'           => $user_id,
			'first_name'   => $parts[0],
			'last_name'    => isset( $parts[1] ) ? $parts[1] : '',
			'display_name' => trim( $name ),
		)
	);
}

/**
 * ویرایش اطلاعات حساب.
 */
function sharjban_rest_update_me( WP_REST_Request $req ) {
	$name = sanitize_text_field( (string) $req->get_param( 'name' ) );
	if ( mb_strlen( $name ) < 3 ) {
		return new WP_Error( 'sharjban_name', __( 'نام و نام خانوادگی را وارد کنید.', 'sharjban' ), array( 'status' => 400 ) );
	}
	sharjban_set_user_name( get_current_user_id(), $name );
	$email = sanitize_email( (string) $req->get_param( 'email' ) );
	if ( $email && is_email( $email ) && ! email_exists( $email ) ) {
		wp_update_user( array( 'ID' => get_current_user_id(), 'user_email' => $email ) );
	}
	return rest_ensure_response( array( 'ok' => true, 'user' => sharjban_user_public() ) );
}

/**
 * آیا کاربر فقط مشتری است (نه مدیر سایت)؟
 */
function sharjban_is_customer_only( $user = null ) {
	$user = $user ? $user : wp_get_current_user();
	return $user && $user->ID && ! user_can( $user, 'edit_posts' );
}

// مشتریان به پیشخوان وردپرس دسترسی ندارند و نوار مدیریت برایشان نمایش داده نمی‌شود
add_action(
	'admin_init',
	static function () {
		if ( sharjban_is_customer_only() && ! wp_doing_ajax() && ! ( defined( 'DOING_CRON' ) && DOING_CRON ) ) {
			wp_safe_redirect( sharjban_link( 'account' ) );
			exit;
		}
	}
);
add_filter( 'show_admin_bar', static fn( $show ) => sharjban_is_customer_only() ? false : $show );

// خروج از حساب از صفحه حساب کاربری
add_action(
	'template_redirect',
	static function () {
		if ( isset( $_GET['sharjban_logout'] ) && isset( $_GET['_wpnonce'] ) && wp_verify_nonce( sanitize_key( $_GET['_wpnonce'] ), 'sharjban_logout' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			wp_logout();
			wp_safe_redirect( home_url( '/' ) );
			exit;
		}
	}
);
