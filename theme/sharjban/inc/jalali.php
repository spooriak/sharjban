<?php
/**
 * تاریخ شمسی برای نمایش تاریخ نوشته‌ها (اگر افزونه پارسی‌دیت فعال نباشد).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

/**
 * تبدیل میلادی به شمسی.
 *
 * @return int[] [سال، ماه، روز]
 */
function sharjban_gregorian_to_jalali( $gy, $gm, $gd ) {
	$g_d_m = array( 0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334 );
	$gy2   = ( $gm > 2 ) ? ( $gy + 1 ) : $gy;
	$days  = 355666 + ( 365 * $gy ) + (int) ( ( $gy2 + 3 ) / 4 ) - (int) ( ( $gy2 + 99 ) / 100 ) + (int) ( ( $gy2 + 399 ) / 400 ) + $gd + $g_d_m[ $gm - 1 ];
	$jy    = -1595 + ( 33 * (int) ( $days / 12053 ) );
	$days %= 12053;
	$jy   += 4 * (int) ( $days / 1461 );
	$days %= 1461;
	if ( $days > 365 ) {
		$jy  += (int) ( ( $days - 1 ) / 365 );
		$days = ( $days - 1 ) % 365;
	}
	if ( $days < 186 ) {
		$jm = 1 + (int) ( $days / 31 );
		$jd = 1 + ( $days % 31 );
	} else {
		$jm = 7 + (int) ( ( $days - 186 ) / 30 );
		$jd = 1 + ( ( $days - 186 ) % 30 );
	}
	return array( $jy, $jm, $jd );
}

/**
 * تاریخ شمسی خوانا، مثل «۲۱ شهریور ۱۴۰۵».
 */
function sharjban_jdate( $timestamp ) {
	$months = array( 'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند' );
	$local  = (int) $timestamp + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS );
	list( $y, $m, $d ) = sharjban_gregorian_to_jalali( (int) gmdate( 'Y', $local ), (int) gmdate( 'n', $local ), (int) gmdate( 'j', $local ) );
	return sharjban_fa_digits( $d . ' ' . $months[ $m - 1 ] . ' ' . $y );
}

/**
 * تاریخ انتشار نوشته.
 */
function sharjban_post_date( $post = null ) {
	// اگر افزونه پارسی‌دیت فعال است، تاریخ را خود آن شمسی می‌کند.
	if ( function_exists( 'parsidate' ) || ! apply_filters( 'sharjban_use_jalali', true ) ) {
		return get_the_date( '', $post );
	}
	return sharjban_jdate( get_post_time( 'U', true, $post ) );
}
