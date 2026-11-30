<?php
/**
 * برگه‌ها: محتوای المنتور (یا نمایش داخلی ویجت‌های شارژبان) و در غیر این صورت محتوای ویرایشگر.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

get_header();

while ( have_posts() ) :
	the_post();
	if ( sharjban_the_builder_content( get_the_ID() ) ) {
		continue;
	}
	$sharjban_crumbs = array();
	foreach ( array_reverse( get_post_ancestors( get_the_ID() ) ) as $sharjban_ancestor ) {
		$sharjban_crumbs[] = array( get_the_title( $sharjban_ancestor ), get_permalink( $sharjban_ancestor ) );
	}
	$sharjban_crumbs[] = array( get_the_title(), null );
	sharjban_page_hero( array( 'crumbs' => $sharjban_crumbs, 'title' => get_the_title(), 'desc' => has_excerpt() ? get_the_excerpt() : '' ) );
	?>
	<article id="post-<?php the_ID(); ?>" <?php post_class( 'container max-w-3xl pb-16' ); ?>>
		<?php if ( has_post_thumbnail() ) : ?>
			<div class="mb-10 overflow-hidden rounded-[32px]"><?php the_post_thumbnail( 'sharjban-wide', array( 'class' => 'w-full' ) ); ?></div>
		<?php endif; ?>
		<div class="prose-sb"><?php the_content(); ?></div>
		<?php wp_link_pages( array( 'before' => '<nav class="mt-8 flex gap-2">', 'after' => '</nav>' ) ); ?>
	</article>
	<?php
	if ( comments_open() || get_comments_number() ) {
		comments_template();
	}
endwhile;

get_footer();
