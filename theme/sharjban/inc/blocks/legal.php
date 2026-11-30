<?php
/**
 * ویجت: بندهای حقوقی با فهرست کناری (قوانین، حریم خصوصی).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Legal extends Sharjban_Block {
	public $name  = 'sb-legal';
	public $title = 'بندهای حقوقی (شارژبان)';
	public $icon  = 'eicon-document-file';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'بندها',
				'fields' => array(
					'items' => array(
						'type'    => 'repeater',
						'label'   => 'بندها',
						'default' => array( array( 'title' => 'بند یک', 'text' => 'متن بند' ) ),
						'fields'  => array(
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'text'  => array( 'type' => 'wysiwyg', 'label' => 'متن', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		$items = (array) $s['items'];
		echo '<section class="container pb-16"><div class="grid gap-10 lg:grid-cols-12"><nav class="lg:col-span-4" aria-label="فهرست بندها"><ol class="space-y-1 rounded-[28px] border border-line bg-white p-4 lg:sticky lg:top-28">';
		foreach ( $items as $i => $it ) {
			echo '<li><a href="#sec-' . (int) ( $i + 1 ) . '" class="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[14px] font-medium text-ink/80 transition hover:bg-brand-100 hover:text-brand-800"><span class="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-cream text-[12px] font-bold text-brand-800">' . esc_html( sharjban_fa_digits( $i + 1 ) ) . '</span>' . esc_html( $it['title'] ) . '</a></li>';
		}
		echo '</ol></nav><div class="space-y-4 lg:col-span-8">';
		foreach ( $items as $i => $it ) {
			echo '<article id="sec-' . (int) ( $i + 1 ) . '" class="rounded-[28px] border border-line bg-white p-6 sm:p-8"><h2 class="text-xl">' . esc_html( $it['title'] ) . '</h2><div class="mt-3">' . sharjban_rich( $it['text'] ) . '</div></article>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</div></div></section>';
	}
}
