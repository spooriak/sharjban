<?php
/**
 * ویجت: نوار لینک به بخش‌های صفحه.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Anchor_Nav extends Sharjban_Block {
	public $name  = 'sb-anchor-nav';
	public $title = 'نوار بخش‌های صفحه (شارژبان)';
	public $icon  = 'eicon-anchor';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'لینک‌ها',
				'fields' => array(
					'links' => array(
						'type'    => 'repeater',
						'label'   => 'لینک‌ها',
						'default' => array( array( 'title' => 'پوشش‌ها', 'url' => '#coverages' ) ),
						'fields'  => array(
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'url'   => array( 'type' => 'url', 'label' => 'لینک (مثلاً #faq)', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		echo '<nav class="container -mt-4 mb-10" aria-label="بخش‌های صفحه"><ul class="no-scrollbar flex gap-2 overflow-x-auto rounded-full bg-white p-1.5 ring-1 ring-line">';
		foreach ( (array) $s['links'] as $l ) {
			echo '<li class="shrink-0"><a' . sharjban_link_attrs( $l['url'] ) . ' class="block rounded-full px-4 py-2 text-[14px] font-semibold text-brand-800 transition hover:bg-brand-100">' . esc_html( $l['title'] ) . '</a></li>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</ul></nav>';
	}
}
