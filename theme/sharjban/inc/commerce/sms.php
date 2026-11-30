<?php
/**
 * ارسال پیامک از طریق پنل‌های رایج ایرانی (ارسال با الگو/پترن).
 *
 * الگوها (در پنل پیامک بسازید و شناسه آن را در تنظیمات وارد کنید):
 *   - کد ورود:            یک متغیر  → code
 *   - پرداخت موفق:        سه متغیر → name, plan, expire
 *   - یادآوری تمدید:      دو متغیر → name, expire
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

/**
 * پنل‌های پشتیبانی‌شده.
 */
function sharjban_sms_providers() {
	return array(
		'none'        => 'بدون پیامک (فقط ثبت در گزارش)',
		'kavenegar'   => 'کاوه‌نگار',
		'smsir'       => 'SMS.ir',
		'melipayamak' => 'ملی پیامک',
		'ippanel'     => 'IPPanel / فراز اس‌ام‌اس',
	);
}

/**
 * ثبت گزارش آخرین پیامک‌ها (برای پیشخوان).
 */
function sharjban_sms_log( $mobile, $template, $params, $ok, $note = '' ) {
	$log = get_option( 'sharjban_sms_log', array() );
	if ( 'otp' === $template ) {
		$params = array( 'code' => '•••••' ); // کد ورود در گزارش ذخیره نمی‌شود
	}
	array_unshift( $log, array( 'time' => time(), 'mobile' => $mobile, 'template' => $template, 'params' => $params, 'ok' => $ok, 'note' => mb_substr( (string) $note, 0, 200 ) ) );
	update_option( 'sharjban_sms_log', array_slice( $log, 0, 30 ), false );
}

/**
 * ارسال پیامک الگو.
 *
 * @param string $mobile   شماره گیرنده.
 * @param string $template otp | paid | reminder.
 * @param array  $params   متغیرها به ترتیب الگو (کلید => مقدار).
 * @return bool
 */
function sharjban_send_sms( $mobile, $template, $params ) {
	$mobile   = sharjban_normalize_mobile( $mobile );
	$provider = sharjban_setting( 'sms_provider' );
	$tpl      = sharjban_setting( 'sms_tpl_' . $template );
	$key      = trim( (string) sharjban_setting( 'sms_api_key' ) );
	$params   = array_map( 'strval', $params );

	if ( ! $mobile ) {
		return false;
	}
	if ( 'none' === $provider || ! $key || ! $tpl ) {
		sharjban_sms_log( $mobile, $template, $params, false, 'پنل پیامک یا الگو تنظیم نشده است' );
		return false;
	}

	$values = array_values( $params );
	$names  = array_keys( $params );
	$args   = array( 'timeout' => 15 );

	switch ( $provider ) {
		case 'kavenegar':
			$query = array( 'receptor' => $mobile, 'template' => $tpl, 'token' => str_replace( ' ', "\u{200C}", $values[0] ) );
			if ( isset( $values[1] ) ) {
				$query['token10'] = $values[1];
			}
			if ( isset( $values[2] ) ) {
				$query['token20'] = $values[2];
			}
			$res = wp_remote_get( 'https://api.kavenegar.com/v1/' . rawurlencode( $key ) . '/verify/lookup.json?' . http_build_query( $query ), $args );
			$body = json_decode( wp_remote_retrieve_body( $res ), true );
			$ok   = ! is_wp_error( $res ) && isset( $body['return']['status'] ) && 200 === (int) $body['return']['status'];
			break;

		case 'smsir':
			$res  = wp_remote_post(
				'https://api.sms.ir/v1/send/verify',
				$args + array(
					'headers' => array( 'X-API-KEY' => $key, 'Content-Type' => 'application/json', 'Accept' => 'application/json' ),
					'body'    => wp_json_encode(
						array(
							'mobile'     => $mobile,
							'templateId' => (int) $tpl,
							'parameters' => array_map( static fn( $n, $v ) => array( 'name' => strtoupper( $n ), 'value' => $v ), $names, $values ),
						)
					),
				)
			);
			$body = json_decode( wp_remote_retrieve_body( $res ), true );
			$ok   = ! is_wp_error( $res ) && isset( $body['status'] ) && 1 === (int) $body['status'];
			break;

		case 'melipayamak':
			$res  = wp_remote_post(
				'https://console.melipayamak.com/api/send/shared/' . rawurlencode( $key ),
				$args + array(
					'headers' => array( 'Content-Type' => 'application/json' ),
					'body'    => wp_json_encode( array( 'bodyId' => (int) $tpl, 'to' => $mobile, 'args' => $values ) ),
				)
			);
			$body = json_decode( wp_remote_retrieve_body( $res ), true );
			$ok   = ! is_wp_error( $res ) && ! empty( $body['recId'] ) && (int) $body['recId'] > 0;
			break;

		case 'ippanel':
			$res  = wp_remote_post(
				'https://api2.ippanel.com/api/v1/sms/pattern/normal/send',
				$args + array(
					'headers' => array( 'apikey' => $key, 'Content-Type' => 'application/json' ),
					'body'    => wp_json_encode(
						array(
							'code'      => $tpl,
							'sender'    => sharjban_setting( 'sms_sender' ),
							'recipient' => $mobile,
							'variable'  => (object) $params,
						)
					),
				)
			);
			$code = (int) wp_remote_retrieve_response_code( $res );
			$ok   = ! is_wp_error( $res ) && $code >= 200 && $code < 300;
			$body = wp_remote_retrieve_body( $res );
			break;

		default:
			$ok   = false;
			$body = 'unknown provider';
	}
	sharjban_sms_log( $mobile, $template, $params, $ok, $ok ? '' : ( is_wp_error( $res ) ? $res->get_error_message() : wp_json_encode( $body, JSON_UNESCAPED_UNICODE ) ) );
	return $ok;
}
