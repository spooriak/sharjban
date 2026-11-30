<?php
/**
 * ویجت: حساب کاربری مشتری (اشتراک‌ها، پرداخت‌ها، اطلاعات حساب).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Account extends Sharjban_Block {
	public $name  = 'sb-account';
	public $title = 'حساب کاربری (شارژبان)';
	public $icon  = 'eicon-person';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'توضیح',
				'fields' => array(
					'info' => array( 'type' => 'text', 'label' => 'یادداشت', 'default' => '', 'description' => 'این بخش برای هر کاربر، اشتراک‌ها و پرداخت‌های خودش را نشان می‌دهد.' ),
				),
			),
		);
	}

	public function render( $s ) {
		$props                = sharjban_account_props();
		$props['checkoutUrl'] = sharjban_link( 'checkout' );
		$props['pricingUrl']  = sharjban_link( 'pricing' );
		echo sharjban_island( 'account', $props, '<section class="container pb-16"><div class="h-[520px] animate-pulse rounded-[32px] bg-white"></div></section>' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
