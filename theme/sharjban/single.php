<?php
/**
 * نمایش یک نوشته وبلاگ.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

get_header();

while ( have_posts() ) :
	the_post();
	$sharjban_cat = sharjban_primary_category();
	?>
	<article id="post-<?php the_ID(); ?>" <?php post_class(); ?>>
		<header class="container max-w-4xl pb-10 pt-8 sm:pt-12">
			<?php
			$sharjban_crumbs = array( array( __( 'وبلاگ', 'sharjban' ), sharjban_link( 'blog' ) ) );
			if ( $sharjban_cat ) {
				$sharjban_crumbs[] = array( $sharjban_cat->name, get_category_link( $sharjban_cat ) );
			}
			sharjban_breadcrumbs( $sharjban_crumbs );
			?>
			<?php if ( $sharjban_cat ) : ?>
				<a href="<?php echo esc_url( get_category_link( $sharjban_cat ) ); ?>" class="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-4 py-1.5 text-[13px] font-semibold text-brand-800"><?php echo sharjban_icon( 'Tag', 'h-3.5 w-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( $sharjban_cat->name ); ?></a>
			<?php endif; ?>
			<h1 class="mt-5 text-3xl leading-[1.5] sm:text-5xl sm:leading-[1.45]"><?php the_title(); ?></h1>
			<div class="mt-6 flex flex-wrap items-center gap-4 text-[14px] text-muted">
				<span class="flex items-center gap-2">
					<?php echo sharjban_avatar( get_the_author() ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<span class="font-bold text-brand-800"><?php the_author(); ?></span>
				</span>
				<span class="flex items-center gap-1.5"><?php echo sharjban_icon( 'CalendarDays' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><time datetime="<?php echo esc_attr( get_the_date( 'c' ) ); ?>"><?php echo esc_html( sharjban_post_date() ); ?></time></span>
				<span class="flex items-center gap-1.5"><?php echo sharjban_icon( 'Clock' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( sharjban_reading_time() ); ?></span>
			</div>
		</header>

		<?php if ( has_post_thumbnail() ) : ?>
			<div class="container max-w-5xl">
				<?php the_post_thumbnail( 'sharjban-wide', array( 'class' => 'aspect-[16/8] w-full rounded-[32px] object-cover' ) ); ?>
			</div>
		<?php endif; ?>

		<div class="container max-w-3xl py-12">
			<div class="prose-sb"><?php the_content(); ?></div>
			<?php wp_link_pages( array( 'before' => '<nav class="mt-8 flex gap-2">', 'after' => '</nav>' ) ); ?>

			<div class="mt-10 flex flex-wrap items-center justify-between gap-4 border-y border-line py-5">
				<div class="flex flex-wrap gap-2">
					<?php
					foreach ( (array) get_the_tags() as $sharjban_tag ) {
						if ( $sharjban_tag ) {
							echo '<a href="' . esc_url( get_tag_link( $sharjban_tag ) ) . '" class="rounded-full bg-cream px-3 py-1 text-[13px] text-brand-800 ring-1 ring-line">#' . esc_html( $sharjban_tag->name ) . '</a>';
						}
					}
					?>
				</div>
				<?php sharjban_share_links(); ?>
			</div>

			<?php
			$sharjban_prev = get_previous_post();
			$sharjban_next = get_next_post();
			if ( $sharjban_prev || $sharjban_next ) :
				?>
				<nav class="mt-8 grid gap-3 sm:grid-cols-2" aria-label="<?php esc_attr_e( 'نوشته‌های قبلی و بعدی', 'sharjban' ); ?>">
					<?php if ( $sharjban_prev ) : ?>
						<a href="<?php echo esc_url( get_permalink( $sharjban_prev ) ); ?>" class="rounded-3xl border border-line bg-white p-5 transition hover:border-brand-800">
							<span class="flex items-center gap-1 text-[12px] text-muted"><?php echo sharjban_icon( 'ChevronRight', 'h-3.5 w-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php esc_html_e( 'نوشته قبلی', 'sharjban' ); ?></span>
							<span class="mt-1 line-clamp-2 block font-bold leading-7 text-brand-800"><?php echo esc_html( get_the_title( $sharjban_prev ) ); ?></span>
						</a>
					<?php endif; ?>
					<?php if ( $sharjban_next ) : ?>
						<a href="<?php echo esc_url( get_permalink( $sharjban_next ) ); ?>" class="rounded-3xl border border-line bg-white p-5 text-end transition hover:border-brand-800 sm:col-start-2">
							<span class="flex items-center justify-end gap-1 text-[12px] text-muted"><?php esc_html_e( 'نوشته بعدی', 'sharjban' ); ?><?php echo sharjban_icon( 'ChevronLeft', 'h-3.5 w-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
							<span class="mt-1 line-clamp-2 block font-bold leading-7 text-brand-800"><?php echo esc_html( get_the_title( $sharjban_next ) ); ?></span>
						</a>
					<?php endif; ?>
				</nav>
			<?php endif; ?>

			<?php
			if ( comments_open() || get_comments_number() ) {
				comments_template();
			}
			?>
		</div>
	</article>

	<?php
	$sharjban_related = new WP_Query(
		array(
			'posts_per_page'      => 3,
			'post__not_in'        => array( get_the_ID() ),
			'category__in'        => wp_get_post_categories( get_the_ID() ),
			'ignore_sticky_posts' => true,
			'no_found_rows'       => true,
		)
	);
	if ( $sharjban_related->post_count < 3 ) {
		$sharjban_related = new WP_Query( array( 'posts_per_page' => 3, 'post__not_in' => array( get_the_ID() ), 'ignore_sticky_posts' => true, 'no_found_rows' => true ) );
	}
	if ( $sharjban_related->have_posts() ) :
		?>
		<section class="bg-white py-16">
			<div class="container">
				<h2 class="text-2xl sm:text-3xl"><?php esc_html_e( 'نوشته‌های مرتبط', 'sharjban' ); ?></h2>
				<div class="mt-8 grid gap-5 md:grid-cols-3">
					<?php
					while ( $sharjban_related->have_posts() ) :
						$sharjban_related->the_post();
						get_template_part( 'template-parts/post-card' );
					endwhile;
					wp_reset_postdata();
					?>
				</div>
			</div>
		</section>
		<?php
	endif;
endwhile;

get_footer();
