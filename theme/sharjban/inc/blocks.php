<?php
/**
 * ثبت ویجت‌ها، اتصال به المنتور و نمایش صفحات ساخته‌شده با ویجت‌ها.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

require SHARJBAN_DIR . '/inc/blocks/class-sharjban-block.php';

/**
 * فهرست ویجت‌ها: شناسه => نام فایل/کلاس.
 */
function sharjban_block_classes() {
	return array(
		'sb-hero'           => 'Hero',
		'sb-page-hero'      => 'Page_Hero',
		'sb-marquee'        => 'Marquee',
		'sb-about'          => 'About',
		'sb-cards'          => 'Cards',
		'sb-dark-panel'     => 'Dark_Panel',
		'sb-text-media'     => 'Text_Media',
		'sb-steps'          => 'Steps',
		'sb-note'           => 'Note',
		'sb-anchor-nav'     => 'Anchor_Nav',
		'sb-consult'        => 'Consult',
		'sb-pricing'        => 'Pricing',
		'sb-testimonials'   => 'Testimonials',
		'sb-faq'            => 'Faq',
		'sb-latest-posts'   => 'Latest_Posts',
		'sb-cta'            => 'Cta',
		'sb-links'          => 'Links',
		'sb-role-tabs'      => 'Role_Tabs',
		'sb-feature-groups' => 'Feature_Groups',
		'sb-calculator'     => 'Calculator',
		'sb-app-showcase'   => 'App_Showcase',
		'sb-guide'          => 'Guide',
		'sb-channel'        => 'Channel',
		'sb-signs'          => 'Signs',
		'sb-contact-form'   => 'Contact_Form',
		'sb-map'            => 'Map',
		'sb-legal'          => 'Legal',
		'sb-auth'           => 'Auth',
		'sb-checkout'       => 'Checkout',
		'sb-account'        => 'Account',
	);
}

/**
 * نمونه یک ویجت.
 *
 * @return Sharjban_Block|null
 */
function sharjban_block( $name ) {
	static $cache = array();
	if ( ! isset( $cache[ $name ] ) ) {
		$classes = sharjban_block_classes();
		if ( ! isset( $classes[ $name ] ) ) {
			return null;
		}
		$class = 'Sharjban_Block_' . $classes[ $name ];
		if ( ! class_exists( $class ) ) {
			require SHARJBAN_DIR . '/inc/blocks/' . strtolower( str_replace( '_', '-', $classes[ $name ] ) ) . '.php';
		}
		$cache[ $name ] = new $class();
	}
	return $cache[ $name ];
}

/**
 * نمایش داده‌های المنتور بدون خود المنتور (فقط ویجت‌های شارژبان).
 */
function sharjban_render_elementor_data( $data ) {
	$html = '';
	foreach ( (array) $data as $el ) {
		if ( ! is_array( $el ) ) {
			continue;
		}
		if ( isset( $el['elType'] ) && 'widget' === $el['elType'] ) {
			$block = sharjban_block( isset( $el['widgetType'] ) ? $el['widgetType'] : '' );
			if ( $block ) {
				$html .= '<div class="sb-w sb-w-' . esc_attr( $block->name ) . '">' . $block->output( isset( $el['settings'] ) ? $el['settings'] : array() ) . '</div>';
			}
		} elseif ( ! empty( $el['elements'] ) ) {
			$html .= sharjban_render_elementor_data( $el['elements'] );
		}
	}
	return $html;
}

/**
 * آیا این برگه با المنتور ساخته شده و المنتور فعال است؟
 */
function sharjban_is_elementor_page( $post_id ) {
	if ( ! did_action( 'elementor/loaded' ) || ! class_exists( '\Elementor\Plugin' ) ) {
		return false;
	}
	$document = \Elementor\Plugin::$instance->documents->get( $post_id );
	return $document && $document->is_built_with_elementor();
}

/**
 * آیا صفحه داخل ویرایشگر المنتور (پیش‌نمایش ویرایش) باز شده است؟
 */
function sharjban_is_elementor_editing() {
	if ( ! did_action( 'elementor/loaded' ) || ! class_exists( '\Elementor\Plugin' ) ) {
		return false;
	}
	$plugin = \Elementor\Plugin::$instance;
	if ( isset( $plugin->preview ) && $plugin->preview->is_preview_mode() ) {
		return true;
	}
	if ( isset( $plugin->editor ) && $plugin->editor->is_edit_mode() ) {
		return true;
	}
	return isset( $_GET['elementor-preview'] ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended
}

/**
 * محتوای یک برگه: المنتور (اگر فعال است) یا نمایش داخلی قالب.
 */
function sharjban_the_builder_content( $post_id ) {
	// در ویرایشگر المنتور خروجی the_content (ناحیه ویرایش #elementor) باید دست‌نخورده چاپ شود
	if ( sharjban_is_elementor_editing() ) {
		the_content();
		return true;
	}

	$raw  = get_post_meta( $post_id, '_elementor_data', true );
	$data = $raw ? ( is_array( $raw ) ? $raw : json_decode( $raw, true ) ) : null;

	if ( sharjban_is_elementor_page( $post_id ) ) {
		ob_start();
		the_content();
		$html = ob_get_clean();
		// اگر المنتور به هر دلیلی ویجت‌های شارژبان را نمایش نداد، صفحه خالی نماند
		if ( ! $data || false !== strpos( $html, 'elementor-widget-sb-' ) || false === strpos( (string) $raw, '"sb-' ) ) {
			echo $html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			return true;
		}
	}
	if ( $data ) {
		echo sharjban_render_elementor_data( $data ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		return true;
	}
	// صفحه آماده‌ای که هنوز داده المنتور ندارد: نمایش مستقیم از طرح پیش‌فرض قالب
	$key = get_post_meta( $post_id, '_sharjban_page_key', true );
	if ( $key && function_exists( 'sharjban_layouts' ) ) {
		$layouts = sharjban_layouts();
		if ( ! empty( $layouts[ $key ] ) ) {
			foreach ( $layouts[ $key ] as $row ) {
				$block = sharjban_block( $row[0] );
				if ( $block ) {
					echo '<div class="sb-w sb-w-' . esc_attr( $block->name ) . '">' . $block->output( $block->normalize_settings( $row[1] ) ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
			}
			return true;
		}
	}
	return false;
}

if ( file_exists( SHARJBAN_DIR . '/inc/elementor.php' ) ) {
	add_action(
		'elementor/init',
		static function () {
			require SHARJBAN_DIR . '/inc/elementor.php';
		}
	);
}
