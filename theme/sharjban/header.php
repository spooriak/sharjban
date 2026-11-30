<?php
/**
 * سربرگ سایت. هدر با React ساخته شده و در مرورگر فعال (هیدریت) می‌شود.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;
$sharjban_current = sharjban_current();
$sharjban_header  = sharjban_has_part( 'header-' . $sharjban_current['nav'] ) ? 'header-' . $sharjban_current['nav'] : 'header-none';
?>
<!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:right-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-lime focus:px-4 focus:py-2"><?php esc_html_e( 'پرش به محتوا', 'sharjban' ); ?></a>
<div id="sb-header" class="contents"<?php echo 'none' !== $sharjban_current['nav'] ? ' data-current="' . esc_attr( $sharjban_current['nav'] ) . '"' : ''; ?>><?php echo sharjban_part( $sharjban_header ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
<main id="main">
