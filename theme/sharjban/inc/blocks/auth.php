<?php
/**
 * ویجت: فرم ورود و ثبت‌نام (نمونه رابط کاربری).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Auth extends Sharjban_Block {
	public $name  = 'sb-auth';
	public $title = 'ورود و ثبت‌نام (شارژبان)';
	public $icon  = 'eicon-lock-user';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'توضیح',
				'fields' => array(
					'image' => array( 'type' => 'media', 'label' => 'تصویر پس‌زمینه کادر کناری', 'default' => 'living-bright.webp' ),
				),
			),
		);
	}

	public function render( $s ) {
		$img = is_array( $s['image'] ) ? $s['image']['url'] : (string) $s['image'];
		echo sharjban_island( 'auth', array( 'accountUrl' => sharjban_link( 'account' ), 'image' => $img ), '<section class="container py-16"><div class="h-[520px] animate-pulse rounded-[36px] bg-white"></div></section>' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
