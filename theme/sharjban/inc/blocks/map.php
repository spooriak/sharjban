<?php
/**
 * ویجت: نقشه / آدرس.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Map extends Sharjban_Block {
	public $name  = 'sb-map';
	public $title = 'نقشه و آدرس (شارژبان)';
	public $icon  = 'eicon-google-maps';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'embed' => array( 'type' => 'textarea', 'label' => 'آدرس جاسازی نقشه (src آی‌فریم نشان، بلد یا گوگل؛ اختیاری)', 'default' => '' ),
					'note'  => array( 'type' => 'text', 'label' => 'یادداشت', 'default' => 'نقشه تعاملی را از تنظیمات این ویجت اضافه کنید.' ),
				),
			),
		);
	}

	public function render( $s ) {
		$src = trim( $s['embed'] );
		if ( preg_match( '/src="([^"]+)"/', $src, $m ) ) {
			$src = $m[1];
		}
		echo '<section id="map" class="container py-10">';
		if ( $src ) {
			echo '<iframe src="' . esc_url( $src ) . '" class="h-96 w-full rounded-[32px] border-0" loading="lazy" title="' . esc_attr__( 'نقشه', 'sharjban' ) . '" allowfullscreen></iframe></section>';
			return;
		}
		echo '<div class="relative grid h-80 place-items-center overflow-hidden rounded-[32px] bg-brand-100" data-reveal><svg class="absolute inset-0 h-full w-full opacity-40" aria-hidden="true"><defs><pattern id="sb-grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#163b35" stroke-opacity=".15"/></pattern></defs><rect width="100%" height="100%" fill="url(#sb-grid)"/><path d="M-20 220 C200 160 380 260 640 180 S1100 120 1400 200" stroke="#fff" stroke-width="18" fill="none"/><path d="M380 -20 C420 120 360 240 440 400" stroke="#fff" stroke-width="12" fill="none"/></svg>';
		echo '<div class="relative text-center"><span class="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-800 text-lime shadow-float">' . sharjban_icon( 'MapPin', 'h-7 w-7' ) . '</span><p class="mt-3 rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-brand-800 shadow-soft">' . esc_html( sharjban_opt( 'address' ) ) . '</p><p class="mt-2 text-[12px] text-muted">' . esc_html( $s['note'] ) . '</p></div></div></section>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
