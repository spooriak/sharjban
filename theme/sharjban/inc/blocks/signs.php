<?php
/**
 * ویجت: تابلوهای آماده چاپ ساختمان.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Signs extends Sharjban_Block {
	public $name  = 'sb-signs';
	public $title = 'تابلوهای آماده ساختمان (شارژبان)';
	public $icon  = 'eicon-gallery-grid';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow' => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'تابلوهای آماده ساختمان' ),
					'title'   => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'چاپ کنید و در فضای مشترک نصب کنید' ),
					'desc'    => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'سه فایل آماده برای اطلاع‌رسانی سریع به ساکنان و کاهش تداخل‌های روزمره ساختمان.' ),
					'items'   => array(
						'type'    => 'repeater',
						'label'   => 'تابلوها',
						'default' => array(
							array( 'icon' => 'ArrowUpDown', 'title' => 'حمل بار با آسانسور', 'text' => 'لطفاً از حمل بار و اثاثیه منزل با آسانسور خودداری فرمایید.', 'btn' => 'دانلود تابلو آسانسور', 'file' => '#' ),
						),
						'fields'  => array(
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'Info' ),
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'text'  => array( 'type' => 'textarea', 'label' => 'متن', 'default' => '' ),
							'btn'   => array( 'type' => 'text', 'label' => 'متن دکمه دانلود', 'default' => 'دانلود' ),
							'file'  => array( 'type' => 'url', 'label' => 'لینک فایل', 'default' => '#' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		echo '<section class="py-16"><div class="container">' . sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'] ) . '<div class="mt-10 grid gap-5 md:grid-cols-3">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		foreach ( (array) $s['items'] as $it ) {
			echo '<div data-reveal><div class="flex aspect-[3/4] flex-col rounded-[28px] border-[10px] border-brand-800 bg-white p-6 text-center shadow-soft"><div class="flex items-center justify-between">' . sharjban_logo_mark( 'h-8 w-8' ) . '<span class="text-[12px] font-bold text-brand-800">' . esc_html( get_bloginfo( 'name' ) ) . '</span></div><div class="flex flex-1 flex-col items-center justify-center"><span class="grid h-24 w-24 place-items-center rounded-full bg-lime text-brand-900">' . sharjban_icon( $it['icon'], 'h-12 w-12' ) . '</span><h3 class="mt-6 text-2xl">' . esc_html( $it['title'] ) . '</h3><p class="mt-3 leading-8 text-muted">' . esc_html( $it['text'] ) . '</p></div><div class="text-[12px] text-muted" dir="ltr">' . esc_html( sharjban_opt( 'phone' ) ) . '</div></div><a' . sharjban_link_attrs( $it['file'] ) . ' download class="btn-outline mt-4 w-full">' . sharjban_icon( 'Download' ) . esc_html( $it['btn'] ) . '</a></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</div></div></section>';
	}
}
