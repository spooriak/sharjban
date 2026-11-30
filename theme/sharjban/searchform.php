<?php
/**
 * فرم جستجو.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;
$sharjban_sid = 'sb-search-' . wp_unique_id();
?>
<form role="search" method="get" action="<?php echo esc_url( home_url( '/' ) ); ?>" class="flex items-center gap-2 rounded-full bg-white p-1.5 ring-1 ring-line focus-within:ring-brand-800">
	<span class="ms-3 text-muted"><?php echo sharjban_icon( 'Search', 'h-5 w-5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
	<label class="sr-only" for="<?php echo esc_attr( $sharjban_sid ); ?>"><?php esc_html_e( 'جستجو', 'sharjban' ); ?></label>
	<input id="<?php echo esc_attr( $sharjban_sid ); ?>" type="search" name="s" value="<?php echo esc_attr( get_search_query() ); ?>" placeholder="<?php esc_attr_e( 'جستجو در وبلاگ…', 'sharjban' ); ?>" class="min-w-0 flex-1 bg-transparent px-1 py-2 text-[15px] outline-none">
	<input type="hidden" name="post_type" value="post">
	<button type="submit" class="btn-dark px-5 py-2.5"><?php esc_html_e( 'جستجو', 'sharjban' ); ?></button>
</form>
