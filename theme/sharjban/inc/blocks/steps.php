<?php
/**
 * ویجت: مراحل (کادر نعنایی با فهرست شماره‌دار، یا ردیف کارت‌ها).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Steps extends Sharjban_Block {
	public $name  = 'sb-steps';
	public $title = 'مراحل (شارژبان)';
	public $icon  = 'eicon-number-field';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow'    => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'راهنمای استفاده' ),
					'title'      => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'چطور با این ابزار شارژ ساختمان را محاسبه کنیم؟' ),
					'style'      => array( 'type' => 'select', 'label' => 'سبک', 'default' => 'panel', 'options' => array( 'panel' => 'کادر نعنایی (تیتر کنار فهرست)', 'row' => 'ردیف کارت‌ها با شماره بزرگ' ) ),
					'marker'     => array( 'type' => 'select', 'label' => 'نشانگر', 'default' => 'number', 'options' => array( 'number' => 'شماره', 'icon' => 'آیکون' ) ),
					'image'      => array( 'type' => 'media', 'label' => 'تصویر زیر تیتر (اختیاری)', 'default' => '' ),
					'note_title' => array( 'type' => 'text', 'label' => 'کادر زیر تیتر: عنوان', 'default' => '' ),
					'note_text'  => array( 'type' => 'textarea', 'label' => 'کادر زیر تیتر: متن', 'default' => '' ),
					'anchor'     => array( 'type' => 'text', 'label' => 'شناسه بخش (برای لینک #)', 'default' => '' ),
					'items'      => array(
						'type'    => 'repeater',
						'label'   => 'مراحل',
						'default' => array(
							array( 'title' => 'واحدها را مشخص کنید', 'text' => 'نام یا شماره، متراژ و تعداد نفرات هر واحد را ثبت کنید.' ),
							array( 'title' => 'هزینه‌ها را اضافه کنید', 'text' => 'مانند نظافت، آب مشترک، تعمیرات یا هر هزینه دیگری که در دوره موردنظر دارید.' ),
							array( 'title' => 'روش تقسیم را انتخاب کنید', 'text' => 'برای هر هزینه، روش برابر، متراژ یا تعداد نفرات را انتخاب کنید.' ),
							array( 'title' => 'نتیجه را بررسی کنید', 'text' => 'سهم جزئی هر هزینه و سهم نهایی هر واحد را بدون نیاز به ورود ببینید.' ),
						),
						'fields'  => array(
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'CheckCircle2' ),
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'text'  => array( 'type' => 'textarea', 'label' => 'متن', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		$items = (array) $s['items'];
		$id    = $s['anchor'] ? ' id="' . esc_attr( $s['anchor'] ) . '"' : '';
		if ( 'row' === $s['style'] ) {
			$cols = count( $items ) >= 4 ? 'md:grid-cols-4' : 'md:grid-cols-3';
			echo '<section' . $id . ' class="py-16 sm:py-24"><div class="container">' . sharjban_heading( $s['eyebrow'], $s['title'], '', 'center' ) . '<ol class="mt-12 grid gap-5 ' . esc_attr( $cols ) . '">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			foreach ( $items as $i => $it ) {
				echo '<li class="relative rounded-[28px] border border-line bg-white p-6" data-reveal><span class="text-5xl font-extrabold text-brand-100">' . esc_html( sharjban_fa_digits( str_pad( (string) ( $i + 1 ), 2, '0', STR_PAD_LEFT ) ) ) . '</span><div class="mt-3 font-bold leading-7 text-brand-800">' . esc_html( $it['title'] ) . '</div><p class="mt-1 text-[14px] leading-7 text-muted">' . esc_html( $it['text'] ) . '</p></li>';
			}
			echo '</ol></div></section>';
			return;
		}
		echo '<section' . $id . ' class="container py-10"><div class="grid gap-10 rounded-[32px] bg-brand-100 p-6 sm:p-12 lg:grid-cols-2"><div>' . sharjban_heading( $s['eyebrow'], $s['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		if ( $s['note_title'] ) {
			echo '<div class="mt-6 rounded-3xl bg-white p-5" data-reveal><h3 class="flex items-center gap-2 text-lg">' . sharjban_icon( 'FileText', 'h-5 w-5' ) . esc_html( $s['note_title'] ) . '</h3><p class="mt-2 text-[14px] leading-7 text-muted">' . esc_html( $s['note_text'] ) . '</p></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo sharjban_img( $s['image'], 'mt-8 hidden h-56 w-full rounded-3xl lg:block' ) . '</div><ol class="space-y-3">'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		foreach ( $items as $i => $it ) {
			$marker = 'icon' === $s['marker']
				? sharjban_icon_tile( $it['icon'], 'dark', 'h-11 w-11 rounded-xl' )
				: '<span class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-lime font-extrabold text-brand-900">' . esc_html( sharjban_fa_digits( $i + 1 ) ) . '</span>';
			echo '<li class="flex gap-4 rounded-3xl bg-white p-5" data-reveal>' . $marker . '<div><div class="font-bold leading-7 text-brand-800">' . esc_html( $it['title'] ) . '</div>' . ( $it['text'] ? '<p class="mt-1 text-[14px] leading-7 text-muted">' . esc_html( $it['text'] ) . '</p>' : '' ) . '</div></li>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
		echo '</ol></div></section>';
	}
}
