<?php
/**
 * ویجت: محاسبه‌گر آنلاین شارژ (تعاملی).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Calculator extends Sharjban_Block {
	public $name  = 'sb-calculator';
	public $title = 'محاسبه‌گر شارژ (شارژبان)';
	public $icon  = 'eicon-number-field';

	public function fields() {
		return array(
			'texts' => array(
				'label'  => 'متن‌ها',
				'fields' => array(
					'eyebrow'     => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'محاسبه‌گر آنلاین · بدون نیاز به ورود' ),
					'title'       => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'محاسبه‌گر شارژ ساختمان' ),
					'desc'        => array( 'type' => 'text', 'label' => 'توضیح', 'default' => 'اطلاعات واحدها و هزینه‌ها را وارد کنید؛ برای دیدن نتیجه به ورود نیازی ندارید.' ),
					'ready_title' => array( 'type' => 'text', 'label' => 'کادر محاسبه: عنوان', 'default' => 'آماده محاسبه‌اید؟' ),
					'ready_text'  => array( 'type' => 'text', 'label' => 'کادر محاسبه: متن', 'default' => 'اعداد به تومان هستند و جمع سهم واحدها دقیقاً با جمع هزینه‌ها برابر می‌ماند.' ),
					'result_note' => array( 'type' => 'textarea', 'label' => 'یادداشت زیر نتیجه', 'default' => 'این نتیجه ذخیره نمی‌شود. برای ثبت خودکار شارژ، پرداخت آنلاین و گزارش مالی، ساختمان خود را در شارژبان بسازید.' ),
					'cta_text'    => array( 'type' => 'text', 'label' => 'دکمه زیر نتیجه', 'default' => 'ساخت رایگان ساختمان' ),
					'cta_url'     => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '{{opt:signup_url}}' ),
				),
			),
			'data'  => array(
				'label'  => 'داده‌های نمونه اولیه',
				'fields' => array(
					'units' => array(
						'type'        => 'repeater',
						'label'       => 'واحدها',
						'title_field' => 'name',
						'default'     => array(
							array( 'name' => 'واحد ۱', 'area' => 80, 'people' => 2 ),
							array( 'name' => 'واحد ۲', 'area' => 120, 'people' => 3 ),
							array( 'name' => 'واحد ۳', 'area' => 100, 'people' => 1 ),
						),
						'fields'      => array(
							'name'   => array( 'type' => 'text', 'label' => 'نام واحد', 'default' => '' ),
							'area'   => array( 'type' => 'number', 'label' => 'متراژ', 'default' => 100 ),
							'people' => array( 'type' => 'number', 'label' => 'تعداد نفرات', 'default' => 2 ),
						),
					),
					'costs' => array(
						'type'    => 'repeater',
						'label'   => 'هزینه‌ها',
						'default' => array(
							array( 'title' => 'نظافت و خدمات', 'amount' => 900000, 'method' => 'equal' ),
							array( 'title' => 'تعمیرات مشاعات', 'amount' => 3000000, 'method' => 'area' ),
							array( 'title' => 'آب مشترک', 'amount' => 600000, 'method' => 'people' ),
						),
						'fields'  => array(
							'title'  => array( 'type' => 'text', 'label' => 'عنوان هزینه', 'default' => '' ),
							'amount' => array( 'type' => 'number', 'label' => 'مبلغ (تومان)', 'default' => 0 ),
							'method' => array( 'type' => 'select', 'label' => 'روش تقسیم', 'default' => 'equal', 'options' => array( 'equal' => 'تقسیم مساوی', 'area' => 'براساس متراژ', 'people' => 'براساس تعداد نفرات' ) ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		$props = array(
			'units'      => array_map( static fn( $u ) => array( 'name' => $u['name'], 'area' => (float) $u['area'], 'people' => (float) $u['people'] ), (array) $s['units'] ),
			'costs'      => array_map( static fn( $c ) => array( 'title' => $c['title'], 'amount' => (float) $c['amount'], 'method' => $c['method'] ), (array) $s['costs'] ),
			'eyebrow'    => $s['eyebrow'],
			'title'      => $s['title'],
			'desc'       => $s['desc'],
			'readyTitle' => $s['ready_title'],
			'readyText'  => $s['ready_text'],
			'resultNote' => $s['result_note'],
			'ctaText'    => $s['cta_text'],
			'ctaUrl'     => sharjban_url( $s['cta_url'] ),
		);
		$fallback = '<section class="container pb-16"><div class="rounded-[32px] border border-line bg-white p-8 shadow-soft sm:p-10">' . sharjban_eyebrow( $s['eyebrow'] ) . '<h2 class="text-3xl sm:text-4xl">' . esc_html( $s['title'] ) . '</h2><p class="mt-2 text-muted">' . esc_html( $s['desc'] ) . '</p><div class="mt-8 h-64 animate-pulse rounded-3xl bg-cream"></div></div></section>';
		echo sharjban_island( 'calculator', $props, $fallback ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
