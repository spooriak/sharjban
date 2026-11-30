<?php
/**
 * صفحه پیدا نشد.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>
<section class="container py-16 sm:py-24">
	<div class="relative overflow-hidden rounded-[40px] bg-brand-800 px-6 py-16 text-center text-white sm:py-24">
		<div class="pointer-events-none absolute -top-20 start-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-lime/15 blur-3xl"></div>
		<div class="relative">
			<div class="text-[96px] font-black leading-none text-lime sm:text-[160px]">۴۰۴</div>
			<h1 class="mt-4 text-3xl text-white sm:text-4xl"><?php esc_html_e( 'این صفحه پیدا نشد', 'sharjban' ); ?></h1>
			<p class="mx-auto mt-3 max-w-md text-white/70"><?php esc_html_e( 'ممکن است آدرس تغییر کرده باشد. از صفحه اصلی یا جستجو در وبلاگ کمک بگیرید.', 'sharjban' ); ?></p>
			<div class="mx-auto mt-8 max-w-md"><?php get_search_form(); ?></div>
			<div class="mt-6 flex flex-wrap justify-center gap-3">
				<a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="btn-lime"><?php esc_html_e( 'صفحه اصلی', 'sharjban' ); ?></a>
				<a href="<?php echo esc_url( sharjban_link( 'blog' ) ); ?>" class="btn-ghost-light"><?php esc_html_e( 'وبلاگ', 'sharjban' ); ?></a>
			</div>
		</div>
	</div>
</section>
<?php
get_footer();
