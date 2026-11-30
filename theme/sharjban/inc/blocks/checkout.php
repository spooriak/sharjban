<?php
/**
 * ویجت: تکمیل خرید اشتراک (انتخاب پلن، ورود، اطلاعات ساختمان و پرداخت).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Checkout extends Sharjban_Block {
	public $name  = 'sb-checkout';
	public $title = 'تکمیل خرید اشتراک (شارژبان)';
	public $icon  = 'eicon-cart';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'توضیح',
				'fields' => array(
					'info' => array( 'type' => 'text', 'label' => 'یادداشت', 'default' => '', 'description' => 'پلن‌ها، قیمت‌ها، تخفیف‌ها و درگاه پرداخت از «شارژبان ← تنظیمات» در پیشخوان تنظیم می‌شوند.' ),
				),
			),
		);
	}

	public function render( $s ) {
		$props = array(
			'plans'      => array_values( sharjban_get_plans() ),
			'periods'    => sharjban_periods(),
			'vat'        => (float) sharjban_setting( 'vat' ),
			'minUnits'   => (int) sharjban_setting( 'min_units' ),
			'maxUnits'   => (int) sharjban_setting( 'max_units' ),
			'testMode'   => sharjban_test_mode(),
			'pricingUrl' => sharjban_link( 'pricing' ),
			'termsUrl'   => sharjban_link( 'rules' ),
		);
		echo sharjban_island( 'checkout', $props, '<section class="container pb-16"><div class="h-[640px] animate-pulse rounded-[32px] bg-white"></div></section>' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
