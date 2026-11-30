<?php
/**
 * ویجت: ردیف لینک‌های «قدم بعدی».
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Links extends Sharjban_Block {
	public $name  = 'sb-links';
	public $title = 'لینک‌های قدم بعدی (شارژبان)';
	public $icon  = 'eicon-link';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow' => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'قدم بعدی' ),
					'title'   => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'پاسخ سوالات و مسیرهای بیشتر' ),
					'links'   => array(
						'type'    => 'repeater',
						'label'   => 'لینک‌ها',
						'default' => array(
							array( 'title' => 'محاسبه آنلاین شارژ', 'url' => '{{link:calculator}}' ),
							array( 'title' => 'راهنمای مدیریت ساختمان', 'url' => '{{link:guide}}' ),
							array( 'title' => 'سوالات متداول', 'url' => '{{link:faq}}' ),
						),
						'fields'  => array(
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'url'   => array( 'type' => 'url', 'label' => 'لینک', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		echo '<section class="container py-10"><div class="flex flex-col gap-6 rounded-[28px] border border-line bg-white p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between" data-reveal><div>' . sharjban_eyebrow( $s['eyebrow'], false, '!mb-2' ) . '<h2 class="text-xl sm:text-2xl">' . esc_html( $s['title'] ) . '</h2></div><ul class="flex flex-wrap gap-2.5">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		foreach ( (array) $s['links'] as $l ) {
			echo '<li><a' . sharjban_link_attrs( $l['url'] ) . ' class="group inline-flex items-center gap-2 rounded-full bg-cream px-5 py-3 text-[15px] font-semibold text-brand-800 ring-1 ring-line transition hover:bg-lime hover:ring-lime">' . esc_html( $l['title'] ) . sharjban_icon( 'ArrowLeft', 'h-4 w-4 transition group-hover:-translate-x-1' ) . '</a></li>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</ul></div></section>';
	}
}
