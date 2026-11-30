<?php
/**
 * ویجت: نوار متحرک تصاویر و کاشی‌ها.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Marquee extends Sharjban_Block {
	public $name  = 'sb-marquee';
	public $title = 'نوار متحرک (شارژبان)';
	public $icon  = 'eicon-slider-push';

	public function fields() {
		$items = array();
		foreach ( array( array( 'bedroom.webp' ), array( '', 'CalendarCheck', 'ثبت شارژ خودکار', 'mint' ), array( 'dining.webp' ), array( '', 'Wifi', 'پرداخت آنلاین', 'dark' ), array( 'room.webp' ), array( '', 'BarChart3', 'گزارش مالی', 'mint' ), array( 'lobby.webp' ), array( '', 'Vote', 'نظرسنجی ساختمان', 'dark' ), array( 'plant.webp' ), array( '', 'BellRing', 'اطلاع‌رسانی پیامکی', 'mint' ), array( 'living-bright.webp' ), array( '', 'Lightbulb', 'پرداخت قبوض', 'dark' ) ) as $it ) {
			$items[] = $it[0]
				? array( 'kind' => 'image', 'image' => $it[0], 'title' => 'تصویر' )
				: array( 'kind' => 'tile', 'icon' => $it[1], 'title' => $it[2], 'tone' => $it[3] );
		}
		return array(
			'content' => array(
				'label'  => 'آیتم‌ها',
				'fields' => array(
					'items' => array(
						'type'   => 'repeater',
						'label'  => 'آیتم‌ها',
						'default' => $items,
						'fields' => array(
							'kind'  => array( 'type' => 'select', 'label' => 'نوع', 'default' => 'tile', 'options' => array( 'tile' => 'کاشی آیکون‌دار', 'image' => 'تصویر' ) ),
							'title' => array( 'type' => 'text', 'label' => 'عنوان کاشی', 'default' => '' ),
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'Sparkles' ),
							'tone'  => array( 'type' => 'select', 'label' => 'رنگ کاشی', 'default' => 'mint', 'options' => array( 'mint' => 'نعنایی', 'dark' => 'سبز تیره' ) ),
							'image' => array( 'type' => 'media', 'label' => 'تصویر', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		ob_start();
		foreach ( (array) $s['items'] as $it ) {
			if ( 'image' === $it['kind'] ) {
				echo sharjban_img( $it['image'], 'h-40 w-56 rounded-3xl sm:h-44 sm:w-64', '', true, 'medium_large' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} else {
				$dark = 'dark' === $it['tone'];
				echo '<div class="flex h-40 w-48 flex-col justify-between rounded-3xl p-5 sm:h-44 sm:w-52 ' . ( $dark ? 'bg-brand-800 text-white' : 'bg-brand-100 text-brand-800' ) . '">' . sharjban_icon_tile( $it['icon'], $dark ? 'lime' : 'dark', 'h-11 w-11' ) . '<span class="text-[17px] font-bold">' . esc_html( $it['title'] ) . '</span></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
		}
		$items = ob_get_clean();
		echo '<div class="marquee-mask overflow-hidden py-6"><div class="flex w-max animate-marquee gap-4 hover:[animation-play-state:paused]"><div class="flex gap-4">' . $items . '</div><div class="flex gap-4" aria-hidden="true">' . $items . '</div></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
