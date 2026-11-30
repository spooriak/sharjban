<?php
/**
 * فهرست نوشته‌ها: وبلاگ، دسته‌ها، برچسب‌ها، نویسنده و جستجو.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

$sharjban_blog_url = sharjban_link( 'blog' );
$sharjban_hero     = array(
	'crumbs' => array( array( __( 'وبلاگ', 'sharjban' ), null ) ),
	'badge'  => __( 'مقالات و آموزش‌ها', 'sharjban' ),
	'title'  => __( 'وبلاگ شارژبان', 'sharjban' ),
	'desc'   => __( 'نکته‌ها، تجربه‌ها و راهنمای کاربردی برای مدیریت شفاف‌تر ساختمان و زندگی آپارتمانی آرام‌تر.', 'sharjban' ),
	'search' => true,
);
$sharjban_blog_page = (int) get_option( 'page_for_posts' );
if ( is_home() && $sharjban_blog_page && get_post_field( 'post_excerpt', $sharjban_blog_page ) ) {
	$sharjban_hero['desc'] = get_post_field( 'post_excerpt', $sharjban_blog_page );
}
if ( is_search() ) {
	$sharjban_hero['crumbs'] = array( array( __( 'وبلاگ', 'sharjban' ), $sharjban_blog_url ), array( __( 'جستجو', 'sharjban' ), null ) );
	/* translators: %s: search query */
	$sharjban_hero['title'] = sprintf( __( 'نتایج جستجو برای «%s»', 'sharjban' ), get_search_query() );
	$sharjban_hero['desc']  = '';
} elseif ( is_archive() ) {
	$sharjban_hero['crumbs'] = array( array( __( 'وبلاگ', 'sharjban' ), $sharjban_blog_url ), array( wp_strip_all_tags( get_the_archive_title() ), null ) );
	$sharjban_hero['title']  = wp_strip_all_tags( preg_replace( '/^[^:：]+[:：]\s*/u', '', get_the_archive_title() ) );
	$sharjban_hero['desc']   = wp_strip_all_tags( get_the_archive_description() );
}
sharjban_page_hero( $sharjban_hero );

$sharjban_cats     = get_categories( array( 'hide_empty' => true, 'number' => 12 ) );
$sharjban_current_cat = is_category() ? get_queried_object_id() : 0;
?>
<section class="container pb-16">
	<?php if ( $sharjban_cats ) : ?>
		<ul class="no-scrollbar mb-8 flex gap-2 overflow-x-auto">
			<li class="shrink-0"><a href="<?php echo esc_url( $sharjban_blog_url ); ?>" class="block rounded-full px-5 py-2.5 text-[14px] font-semibold ring-1 transition <?php echo ( is_home() ) ? 'bg-brand-800 text-white ring-brand-800' : 'bg-white text-brand-800 ring-line hover:ring-brand-800'; ?>"><?php esc_html_e( 'همه', 'sharjban' ); ?></a></li>
			<?php foreach ( $sharjban_cats as $sharjban_cat ) : ?>
				<li class="shrink-0"><a href="<?php echo esc_url( get_category_link( $sharjban_cat ) ); ?>" class="block rounded-full px-5 py-2.5 text-[14px] font-semibold ring-1 transition <?php echo ( $sharjban_current_cat === $sharjban_cat->term_id ) ? 'bg-brand-800 text-white ring-brand-800' : 'bg-white text-brand-800 ring-line hover:ring-brand-800'; ?>"><?php echo esc_html( $sharjban_cat->name ); ?></a></li>
			<?php endforeach; ?>
		</ul>
	<?php endif; ?>

	<?php if ( have_posts() ) : ?>
		<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
			<?php
			while ( have_posts() ) :
				the_post();
				get_template_part( 'template-parts/post-card' );
			endwhile;
			?>
		</div>
		<?php sharjban_pagination(); ?>
	<?php else : ?>
		<div class="rounded-[32px] border border-dashed border-line bg-white p-10 text-center sm:p-16">
			<span class="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-100 text-brand-800"><?php echo sharjban_icon( 'Inbox', 'h-7 w-7' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
			<h2 class="mt-5 text-2xl"><?php esc_html_e( 'نوشته‌ای پیدا نشد', 'sharjban' ); ?></h2>
			<p class="mt-2 text-muted"><?php esc_html_e( 'عبارت دیگری را جستجو کنید یا به فهرست همه نوشته‌ها برگردید.', 'sharjban' ); ?></p>
			<a href="<?php echo esc_url( $sharjban_blog_url ); ?>" class="btn-dark mt-6"><?php esc_html_e( 'همه نوشته‌ها', 'sharjban' ); ?></a>
		</div>
	<?php endif; ?>
</section>
