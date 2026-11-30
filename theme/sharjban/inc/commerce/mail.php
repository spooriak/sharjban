<?php
/**
 * ایمیل‌های قالب (قالب HTML راست‌چین) و اتصال SMTP.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

// ارسال از طریق SMTP (اگر در تنظیمات فعال شده باشد)
add_action(
	'phpmailer_init',
	static function ( $mailer ) {
		if ( 'yes' !== sharjban_setting( 'smtp_enabled' ) || ! sharjban_setting( 'smtp_host' ) ) {
			return;
		}
		$mailer->isSMTP();
		$mailer->Host       = sharjban_setting( 'smtp_host' );
		$mailer->Port       = (int) sharjban_setting( 'smtp_port' );
		$mailer->SMTPAuth   = (bool) sharjban_setting( 'smtp_user' );
		$mailer->Username   = sharjban_setting( 'smtp_user' );
		$mailer->Password   = sharjban_setting( 'smtp_pass' );
		$mailer->SMTPSecure = 'none' === sharjban_setting( 'smtp_secure' ) ? '' : sharjban_setting( 'smtp_secure' );
		$mailer->CharSet    = 'UTF-8';
	}
);

add_filter(
	'wp_mail_from',
	static function ( $from ) {
		$custom = sharjban_setting( 'mail_from' );
		return is_email( $custom ) ? $custom : $from;
	}
);
add_filter(
	'wp_mail_from_name',
	static function ( $name ) {
		$custom = sharjban_setting( 'mail_from_name' );
		return $custom ? $custom : ( 'WordPress' === $name ? get_bloginfo( 'name' ) : $name );
	}
);

/**
 * ایمیل مدیر برای اطلاع‌رسانی‌ها.
 */
function sharjban_admin_email() {
	$email = sharjban_setting( 'notify_email' );
	return is_email( $email ) ? $email : get_option( 'admin_email' );
}

/**
 * ارسال ایمیل با قالب شارژبان.
 *
 * @param string $to     گیرنده.
 * @param string $subject موضوع.
 * @param string $title  تیتر داخل ایمیل.
 * @param array  $rows   ردیف‌ها: متن ساده یا [برچسب، مقدار].
 * @param array  $button [متن، لینک] (اختیاری).
 */
function sharjban_mail( $to, $subject, $title, $rows = array(), $button = array() ) {
	if ( ! is_email( $to ) ) {
		return false;
	}
	$html  = '<div dir="rtl" style="background:#f7f8f5;padding:32px 12px;font-family:Tahoma,Vazirmatn,sans-serif;color:#17201d">';
	$html .= '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:24px;overflow:hidden;border:1px solid #e3ebe7">';
	$html .= '<div style="background:#163b35;color:#fff;padding:22px 28px;font-size:18px;font-weight:bold"><span style="display:inline-block;background:#d8f36a;color:#163b35;border-radius:10px;padding:2px 10px;margin-left:8px">▮▮▮</span>' . esc_html( get_bloginfo( 'name' ) ) . '</div>';
	$html .= '<div style="padding:28px"><h1 style="margin:0 0 16px;font-size:20px;color:#163b35">' . esc_html( $title ) . '</h1>';
	foreach ( $rows as $row ) {
		if ( is_array( $row ) ) {
			$html .= '<div style="display:flex;justify-content:space-between;border-bottom:1px solid #eef2f0;padding:10px 0;font-size:14px"><span style="color:#5e6b66">' . esc_html( $row[0] ) . '</span><strong style="color:#163b35">' . esc_html( $row[1] ) . '</strong></div>';
		} else {
			$html .= '<p style="font-size:14px;line-height:2;margin:0 0 12px">' . esc_html( $row ) . '</p>';
		}
	}
	if ( $button ) {
		$html .= '<p style="margin:24px 0 0"><a href="' . esc_url( $button[1] ) . '" style="display:inline-block;background:#d8f36a;color:#163b35;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:999px">' . esc_html( $button[0] ) . '</a></p>';
	}
	$html .= '</div><div style="padding:16px 28px;background:#f7f8f5;color:#5e6b66;font-size:12px">' . esc_html( home_url( '/' ) ) . '</div></div></div>';
	return wp_mail( $to, $subject, $html, array( 'Content-Type: text/html; charset=UTF-8' ) );
}
