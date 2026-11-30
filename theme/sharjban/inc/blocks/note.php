<?php
/**
 * ویجت: کادر یادداشت (تیره، نعنایی یا لایم).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Note extends Sharjban_Block {
	public $name  = 'sb-note';
	public $title = 'کادر یادداشت (شارژبان)';
	public $icon  = 'eicon-alert';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'icon'     => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'Info' ),
					'title'    => array( 'type' => 'text', 'label' => 'عنوان', 'default' => 'یادداشت' ),
					'text'     => array( 'type' => 'textarea', 'label' => 'متن', 'default' => '' ),
					'tone'     => array( 'type' => 'select', 'label' => 'رنگ', 'default' => 'dark', 'options' => array( 'dark' => 'سبز تیره', 'mint' => 'نعنایی', 'lime' => 'لایم' ) ),
					'btn_text' => array( 'type' => 'text', 'label' => 'دکمه', 'default' => '' ),
					'btn_url'  => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '' ),
				),
			),
		);
	}

	public function render( $s ) {
		$dark  = 'dark' === $s['tone'];
		$boxes = array( 'dark' => 'bg-brand-800 text-white', 'mint' => 'bg-brand-100', 'lime' => 'bg-lime' );
		echo '<section class="container py-4"><div class="flex flex-col gap-4 rounded-[28px] p-6 sm:flex-row sm:items-center sm:p-8 ' . esc_attr( isset( $boxes[ $s['tone'] ] ) ? $boxes[ $s['tone'] ] : $boxes['dark'] ) . '" data-reveal>';
		echo $dark ? '<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-lime">' . sharjban_icon( $s['icon'], 'h-6 w-6' ) . '</span>' : sharjban_icon_tile( $s['icon'], 'dark' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '<div class="flex-1"><h3 class="text-lg ' . ( $dark ? 'text-white' : '' ) . '">' . esc_html( $s['title'] ) . '</h3><p class="mt-1 leading-8 ' . ( $dark ? 'text-white/75' : 'text-muted' ) . '">' . esc_html( $s['text'] ) . '</p></div>';
		echo sharjban_button( $s['btn_text'], $s['btn_url'], $dark ? 'lime' : 'dark', true, 'shrink-0' ) . '</div></section>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
