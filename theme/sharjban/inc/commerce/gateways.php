<?php
/**
 * درگاه‌های پرداخت: آزمایشی (داخلی)، زرین‌پال، زیبال.
 * مبالغ سفارش به تومان ذخیره و هنگام ارسال به درگاه به ریال تبدیل می‌شوند.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

/**
 * درگاه‌های موجود.
 */
function sharjban_gateways() {
	return array(
		'test'     => 'درگاه آزمایشی (بدون پرداخت واقعی)',
		'zarinpal' => 'زرین‌پال',
		'zibal'    => 'زیبال',
	);
}

/**
 * درگاه فعال (در حالت آزمایشی همیشه درگاه آزمایشی).
 */
function sharjban_active_gateway() {
	$g = sharjban_test_mode() ? 'test' : sharjban_setting( 'gateway' );
	return isset( sharjban_gateways()[ $g ] ) ? $g : 'test';
}

/**
 * آدرس بازگشت از درگاه.
 */
function sharjban_callback_url( $order_id ) {
	return add_query_arg(
		array(
			'sharjban_pay' => 'callback',
			'sb_order'     => $order_id,
			'key'          => get_post_meta( $order_id, '_order_key', true ),
		),
		home_url( '/' )
	);
}

/**
 * درخواست JSON به درگاه.
 */
function sharjban_gateway_post( $url, $body, $headers = array() ) {
	$res = wp_remote_post(
		$url,
		array(
			'timeout' => 20,
			'headers' => array_merge( array( 'Content-Type' => 'application/json', 'Accept' => 'application/json' ), $headers ),
			'body'    => wp_json_encode( $body ),
		)
	);
	if ( is_wp_error( $res ) ) {
		return $res;
	}
	return json_decode( wp_remote_retrieve_body( $res ), true );
}

/**
 * شروع پرداخت: آدرسی که کاربر باید به آن هدایت شود.
 *
 * @return string|WP_Error
 */
function sharjban_gateway_request( $order_id ) {
	$gateway = sharjban_active_gateway();
	$rial    = (int) get_post_meta( $order_id, '_total', true ) * 10;
	$mobile  = get_post_meta( $order_id, '_mobile', true );
	$desc    = sprintf( 'خرید %s - سفارش %d', get_post_meta( $order_id, '_plan_name', true ), $order_id );
	update_post_meta( $order_id, '_gateway', $gateway );

	switch ( $gateway ) {
		case 'zarinpal':
			$base = 'yes' === sharjban_setting( 'zarinpal_sandbox' ) ? 'https://sandbox.zarinpal.com' : 'https://payment.zarinpal.com';
			$res  = sharjban_gateway_post(
				$base . '/pg/v4/payment/request.json',
				array(
					'merchant_id'  => sharjban_setting( 'zarinpal_merchant' ),
					'amount'       => $rial,
					'callback_url' => sharjban_callback_url( $order_id ),
					'description'  => $desc,
					'metadata'     => array( 'mobile' => $mobile, 'order_id' => (string) $order_id ),
				)
			);
			if ( is_wp_error( $res ) ) {
				return $res;
			}
			if ( isset( $res['data']['code'] ) && 100 === (int) $res['data']['code'] && ! empty( $res['data']['authority'] ) ) {
				update_post_meta( $order_id, '_authority', $res['data']['authority'] );
				return $base . '/pg/StartPay/' . rawurlencode( $res['data']['authority'] );
			}
			return new WP_Error( 'sharjban_gateway', 'زرین‌پال: ' . wp_json_encode( isset( $res['errors'] ) ? $res['errors'] : $res, JSON_UNESCAPED_UNICODE ) );

		case 'zibal':
			$res = sharjban_gateway_post(
				'https://gateway.zibal.ir/v1/request',
				array(
					'merchant'    => sharjban_setting( 'zibal_merchant' ),
					'amount'      => $rial,
					'callbackUrl' => sharjban_callback_url( $order_id ),
					'description' => $desc,
					'orderId'     => (string) $order_id,
					'mobile'      => $mobile,
				)
			);
			if ( is_wp_error( $res ) ) {
				return $res;
			}
			if ( isset( $res['result'] ) && 100 === (int) $res['result'] && ! empty( $res['trackId'] ) ) {
				update_post_meta( $order_id, '_authority', (string) $res['trackId'] );
				return 'https://gateway.zibal.ir/start/' . rawurlencode( (string) $res['trackId'] );
			}
			return new WP_Error( 'sharjban_gateway', 'زیبال: ' . ( isset( $res['message'] ) ? $res['message'] : wp_json_encode( $res, JSON_UNESCAPED_UNICODE ) ) );

		default:
			return add_query_arg(
				array(
					'sharjban_pay' => 'test',
					'sb_order'     => $order_id,
					'key'          => get_post_meta( $order_id, '_order_key', true ),
				),
				home_url( '/' )
			);
	}
}

/**
 * تأیید پرداخت پس از بازگشت از درگاه.
 *
 * @return array{ok:bool, ref?:string, card?:string, message?:string}
 */
function sharjban_gateway_verify( $order_id, $request ) {
	$gateway = get_post_meta( $order_id, '_gateway', true );
	$rial    = (int) get_post_meta( $order_id, '_total', true ) * 10;
	$auth    = get_post_meta( $order_id, '_authority', true );

	switch ( $gateway ) {
		case 'zarinpal':
			if ( ! isset( $request['Status'] ) || 'OK' !== $request['Status'] || ! isset( $request['Authority'] ) || $request['Authority'] !== $auth ) {
				return array( 'ok' => false, 'message' => 'پرداخت لغو شد یا ناموفق بود.' );
			}
			$base = 'yes' === sharjban_setting( 'zarinpal_sandbox' ) ? 'https://sandbox.zarinpal.com' : 'https://payment.zarinpal.com';
			$res  = sharjban_gateway_post( $base . '/pg/v4/payment/verify.json', array( 'merchant_id' => sharjban_setting( 'zarinpal_merchant' ), 'amount' => $rial, 'authority' => $auth ) );
			if ( ! is_wp_error( $res ) && isset( $res['data']['code'] ) && in_array( (int) $res['data']['code'], array( 100, 101 ), true ) ) {
				return array( 'ok' => true, 'ref' => (string) $res['data']['ref_id'], 'card' => isset( $res['data']['card_pan'] ) ? $res['data']['card_pan'] : '' );
			}
			return array( 'ok' => false, 'message' => 'تأیید پرداخت از زرین‌پال انجام نشد.' );

		case 'zibal':
			if ( empty( $request['trackId'] ) || (string) $request['trackId'] !== (string) $auth || ( isset( $request['success'] ) && '1' !== (string) $request['success'] ) ) {
				return array( 'ok' => false, 'message' => 'پرداخت لغو شد یا ناموفق بود.' );
			}
			$res = sharjban_gateway_post( 'https://gateway.zibal.ir/v1/verify', array( 'merchant' => sharjban_setting( 'zibal_merchant' ), 'trackId' => $auth ) );
			if ( ! is_wp_error( $res ) && isset( $res['result'] ) && in_array( (int) $res['result'], array( 100, 201 ), true ) && ( ! isset( $res['amount'] ) || (int) $res['amount'] === $rial ) ) {
				return array( 'ok' => true, 'ref' => isset( $res['refNumber'] ) ? (string) $res['refNumber'] : (string) $auth, 'card' => isset( $res['cardNumber'] ) ? $res['cardNumber'] : '' );
			}
			return array( 'ok' => false, 'message' => 'تأیید پرداخت از زیبال انجام نشد.' );

		default:
			if ( isset( $request['test_status'] ) && 'ok' === $request['test_status'] ) {
				return array( 'ok' => true, 'ref' => 'TEST-' . strtoupper( wp_generate_password( 8, false ) ), 'card' => '6037-99**-****-1234' );
			}
			return array( 'ok' => false, 'message' => 'پرداخت آزمایشی لغو شد.' );
	}
}

/**
 * صفحه پرداخت آزمایشی (شبیه‌ساز درگاه).
 */
function sharjban_render_test_gateway( $order_id ) {
	$cb = sharjban_callback_url( $order_id );
	status_header( 200 );
	nocache_headers();
	get_header();
	?>
	<section class="container py-16">
		<div class="mx-auto max-w-lg overflow-hidden rounded-[32px] border border-line bg-white shadow-float">
			<div class="bg-brand-800 p-6 text-white">
				<div class="text-[13px] text-lime">درگاه پرداخت آزمایشی</div>
				<div class="mt-1 text-2xl font-extrabold"><?php echo esc_html( sharjban_toman( get_post_meta( $order_id, '_total', true ) ) ); ?></div>
				<div class="mt-1 text-[13px] text-white/70"><?php echo esc_html( get_post_meta( $order_id, '_plan_name', true ) ); ?> · سفارش <?php echo esc_html( sharjban_fa_digits( $order_id ) ); ?></div>
			</div>
			<div class="p-6">
				<p class="rounded-2xl bg-lime/40 p-4 text-[14px] leading-7 text-brand-900">این صفحه فقط در «حالت آزمایشی» نمایش داده می‌شود و پولی کسر نمی‌شود. برای پرداخت واقعی، درگاه را در «شارژبان ← تنظیمات ← پرداخت» تنظیم و حالت آزمایشی را خاموش کنید.</p>
				<div class="mt-6 grid gap-3 sm:grid-cols-2">
					<a href="<?php echo esc_url( add_query_arg( 'test_status', 'ok', $cb ) ); ?>" class="btn-dark">پرداخت موفق</a>
					<a href="<?php echo esc_url( add_query_arg( 'test_status', 'cancel', $cb ) ); ?>" class="btn-outline">انصراف از پرداخت</a>
				</div>
			</div>
		</div>
	</section>
	<?php
	get_footer();
}
