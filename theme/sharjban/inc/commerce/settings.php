<?php
/**
 * تنظیمات فروش اشتراک: پلن‌ها، قیمت‌ها، درگاه، پیامک، ایمیل.
 * همه در یک گزینه (sharjban_settings) ذخیره می‌شوند و از «شارژبان ← تنظیمات» در پیشخوان ویرایش می‌شوند.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

/**
 * مقادیر پیش‌فرض.
 */
function sharjban_settings_defaults() {
	return array(
		// عمومی
		'test_mode'        => 'yes',
		'vat'              => 10,
		'min_units'        => 1,
		'max_units'        => 5000,
		'discount_6'       => 10,
		'discount_12'      => 20,
		'app_url'          => '',
		'admin_mobile'     => '',
		'api_key'          => wp_generate_password( 32, false ),
		// پلن‌ها
		'plans'            => array(
			array(
				'key'      => 'free',
				'name'     => 'اشتراک رایگان',
				'tag'      => 'مناسب برای شروع',
				'rate'     => 0,
				'featured' => '',
				'includes' => '',
				'features' => "ثبت شارژ و بدهی\nمدیریت دریافتی‌ها\nمدیریت هزینه‌ها\nگفتگو\nتابلو اعلانات آنلاین\nایجاد ساختمان\nدفترچه امور خدماتی\nپرداخت قبض‌های عمومی\nانتقال مدیریت، ایجاد دوره",
			),
			array(
				'key'      => 'basic',
				'name'     => 'اشتراک پایه',
				'tag'      => 'پرطرفدارترین اشتراک',
				'rate'     => 12000,
				'featured' => 'yes',
				'includes' => 'همه امکانات رایگان، به‌علاوه:',
				'features' => "پیامک اطلاع‌رسانی خودکار\nپرداخت آنلاین شارژ\nسیستم پاداش و جریمه در پرداخت\nمدیریت امن پیوست‌ها\nدرآمدها (سایر دریافتی‌ها)\nعودت وجه\nتعریف اعضای هیئت‌مدیره\nنظرسنجی\nیادآور\nاسناد ساختمان\nتاریخچه فعالیت‌های اخیر\nانتقال فوری اطلاعات صدها واحد\nپیامک اطلاع‌رسانی هیئت‌مدیره\nتفکیک صندوق شارژ، عمرانی و دیگر هزینه‌ها\nمدیریت تعهدات مالی ساختمان",
			),
			array(
				'key'      => 'advanced',
				'name'     => 'اشتراک پیشرفته',
				'tag'      => 'ویژه مجتمع‌های بزرگ',
				'rate'     => 25000,
				'featured' => '',
				'includes' => 'همه امکانات پایه، به‌علاوه:',
				'features' => "مدیریت مشاعات\nویرایش قالب پیامکی\nویرایش سربرگ گزارش‌ها\nپیامک اطلاع‌رسانی هیئت‌مدیره\nکنترل تردد\nگزارشات پیشرفته مالی\nمدیریت تعهدات مالی ساختمان\nامکان اتصال API\nنگهبان",
			),
		),
		// درگاه
		'gateway'          => 'test',
		'zarinpal_merchant' => '',
		'zarinpal_sandbox' => '',
		'zibal_merchant'   => '',
		// پیامک
		'sms_provider'     => 'none',
		'sms_api_key'      => '',
		'sms_sender'       => '',
		'sms_tpl_otp'      => '',
		'sms_tpl_paid'     => '',
		'sms_tpl_reminder' => '',
		// ایمیل
		'mail_from_name'   => '',
		'mail_from'        => '',
		'smtp_enabled'     => '',
		'smtp_host'        => '',
		'smtp_port'        => 587,
		'smtp_secure'      => 'tls',
		'smtp_user'        => '',
		'smtp_pass'        => '',
		'notify_email'     => '',
	);
}

/**
 * همه تنظیمات یا یک مقدار.
 */
function sharjban_setting( $key = null ) {
	static $cache = null;
	if ( null === $cache || 'refresh' === $key ) {
		$saved = get_option( 'sharjban_settings', array() );
		$cache = array_merge( sharjban_settings_defaults(), is_array( $saved ) ? $saved : array() );
		if ( 'refresh' === $key ) {
			return $cache;
		}
	}
	if ( null === $key ) {
		return $cache;
	}
	return isset( $cache[ $key ] ) ? $cache[ $key ] : null;
}

/**
 * ذخیره بخشی از تنظیمات.
 */
function sharjban_update_settings( $values ) {
	$all = array_merge( sharjban_setting(), $values );
	update_option( 'sharjban_settings', $all, false );
	sharjban_setting( 'refresh' );
}

/**
 * حالت آزمایشی فعال است؟
 */
function sharjban_test_mode() {
	return 'yes' === sharjban_setting( 'test_mode' );
}

/**
 * پلن‌ها به شکل قابل استفاده.
 */
function sharjban_get_plans() {
	$out = array();
	foreach ( (array) sharjban_setting( 'plans' ) as $p ) {
		if ( empty( $p['key'] ) || empty( $p['name'] ) ) {
			continue;
		}
		$out[ $p['key'] ] = array(
			'key'      => sanitize_key( $p['key'] ),
			'name'     => $p['name'],
			'tag'      => isset( $p['tag'] ) ? $p['tag'] : '',
			'rate'     => (float) $p['rate'],
			'featured' => ! empty( $p['featured'] ),
			'includes' => isset( $p['includes'] ) ? $p['includes'] : '',
			'features' => sharjban_lines( isset( $p['features'] ) ? $p['features'] : '' ),
		);
	}
	return $out;
}

/**
 * دوره‌ها و تخفیف‌ها.
 */
function sharjban_periods() {
	return array(
		3  => 0,
		6  => (float) sharjban_setting( 'discount_6' ),
		12 => (float) sharjban_setting( 'discount_12' ),
	);
}

/**
 * محاسبه قیمت (همیشه سمت سرور؛ مبلغ نهایی به تومان).
 *
 * @return array|WP_Error
 */
function sharjban_quote( $plan_key, $units, $months ) {
	$plans   = sharjban_get_plans();
	$periods = sharjban_periods();
	$units   = (int) $units;
	$months  = (int) $months;
	if ( ! isset( $plans[ $plan_key ] ) || $plans[ $plan_key ]['rate'] <= 0 ) {
		return new WP_Error( 'sharjban_plan', __( 'پلن انتخاب‌شده معتبر نیست.', 'sharjban' ) );
	}
	if ( ! isset( $periods[ $months ] ) ) {
		return new WP_Error( 'sharjban_period', __( 'دوره اشتراک معتبر نیست.', 'sharjban' ) );
	}
	if ( $units < (int) sharjban_setting( 'min_units' ) || $units > (int) sharjban_setting( 'max_units' ) ) {
		return new WP_Error( 'sharjban_units', __( 'تعداد واحد معتبر نیست.', 'sharjban' ) );
	}
	$plan     = $plans[ $plan_key ];
	$discount = $periods[ $months ];
	$full     = (int) round( $plan['rate'] * $units * $months );
	$subtotal = (int) round( $full * ( 1 - $discount / 100 ) );
	$vat      = (int) round( $subtotal * (float) sharjban_setting( 'vat' ) / 100 );
	return array(
		'plan'          => $plan_key,
		'plan_name'     => $plan['name'],
		'rate'          => $plan['rate'],
		'units'         => $units,
		'months'        => $months,
		'discount'      => $discount,
		'full'          => $full,
		'discount_amount' => $full - $subtotal,
		'subtotal'      => $subtotal,
		'vat_percent'   => (float) sharjban_setting( 'vat' ),
		'vat'           => $vat,
		'total'         => $subtotal + $vat,
	);
}

/**
 * مبلغ خوانا.
 */
function sharjban_toman( $amount ) {
	return sharjban_number( $amount ) . ' تومان';
}

/**
 * نرمال‌سازی شماره موبایل ایران (09xxxxxxxxx).
 */
function sharjban_normalize_mobile( $mobile ) {
	$m = preg_replace( '/\D/', '', sharjban_en_digits( (string) $mobile ) );
	if ( 0 === strpos( $m, '0098' ) ) {
		$m = substr( $m, 4 );
	} elseif ( 0 === strpos( $m, '98' ) && 12 === strlen( $m ) ) {
		$m = substr( $m, 2 );
	}
	if ( 10 === strlen( $m ) && '9' === $m[0] ) {
		$m = '0' . $m;
	}
	return preg_match( '/^09\d{9}$/', $m ) ? $m : '';
}
