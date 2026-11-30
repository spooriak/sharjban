<?php
/**
 * توابع نمایشی قالب‌های وبلاگ.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

/**
 * مسیر صفحه (breadcrumb).
 *
 * @param array $crumbs [ [label, url|null], ... ]
 */
function sharjban_breadcrumbs( $crumbs ) {
	echo '<nav aria-label="' . esc_attr__( 'مسیر صفحه', 'sharjban' ) . '" class="mb-8"><ol class="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">';
	echo '<li><a href="' . esc_url( home_url( '/' ) ) . '" class="hover:text-brand-800">' . esc_html__( 'خانه', 'sharjban' ) . '</a></li>';
	foreach ( $crumbs as $crumb ) {
		echo '<li class="flex items-center gap-1.5">' . sharjban_icon( 'ChevronLeft', 'h-3.5 w-3.5 opacity-50' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		if ( ! empty( $crumb[1] ) ) {
			echo '<a href="' . esc_url( $crumb[1] ) . '" class="hover:text-brand-800">' . esc_html( $crumb[0] ) . '</a>';
		} else {
			echo '<span class="font-semibold text-brand-800">' . esc_html( $crumb[0] ) . '</span>';
		}
		echo '</li>';
	}
	echo '</ol></nav>';
}

/**
 * سربرگ صفحات وبلاگ (هم‌شکل PageHero در React).
 */
function sharjban_page_hero( $args ) {
	$args = wp_parse_args( $args, array( 'crumbs' => array(), 'badge' => '', 'title' => '', 'desc' => '', 'search' => false ) );
	?>
	<section class="relative overflow-hidden pb-12 pt-8 sm:pb-16 sm:pt-12">
		<div class="pointer-events-none absolute -top-32 end-[-10%] h-[420px] w-[420px] rounded-full bg-brand-100/70 blur-3xl"></div>
		<div class="container relative">
			<?php sharjban_breadcrumbs( $args['crumbs'] ); ?>
			<div class="max-w-3xl">
				<?php if ( $args['badge'] ) : ?>
					<span class="mb-6 inline-flex items-center gap-2 rounded-full bg-brand-100 py-1.5 pe-4 ps-1.5 text-[13px] font-semibold text-brand-800">
						<span class="grid h-6 w-6 place-items-center rounded-full bg-brand-800 text-lime"><?php echo sharjban_icon( 'PenLine', 'h-3.5 w-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
						<?php echo esc_html( $args['badge'] ); ?>
					</span>
				<?php endif; ?>
				<h1 class="text-[32px] leading-[1.4] sm:text-5xl sm:leading-[1.35] lg:text-[56px]"><?php echo esc_html( $args['title'] ); ?></h1>
				<?php if ( $args['desc'] ) : ?>
					<p class="mt-5 max-w-2xl text-[16px] leading-8 text-muted sm:text-[18px] sm:leading-9"><?php echo esc_html( $args['desc'] ); ?></p>
				<?php endif; ?>
				<?php if ( $args['search'] ) : ?>
					<div class="mt-8 max-w-md"><?php get_search_form(); ?></div>
				<?php endif; ?>
			</div>
		</div>
	</section>
	<?php
}

/**
 * اولین دسته‌بندی نوشته.
 */
function sharjban_primary_category( $post = null ) {
	$cats = get_the_category( $post ? $post->ID : 0 );
	return $cats ? $cats[0] : null;
}

/**
 * زمان تقریبی مطالعه.
 */
function sharjban_reading_time( $post = null ) {
	$text    = wp_strip_all_tags( get_post_field( 'post_content', $post ) );
	$words   = count( preg_split( '/\s+/u', trim( $text ) ) );
	$minutes = max( 1, (int) ceil( $words / 200 ) );
	/* translators: %s: minutes */
	return sprintf( __( '%s دقیقه مطالعه', 'sharjban' ), sharjban_fa_digits( $minutes ) );
}

/**
 * صفحه‌بندی.
 */
function sharjban_pagination() {
	$links = paginate_links(
		array(
			'type'      => 'array',
			'mid_size'  => 1,
			'prev_text' => sharjban_icon( 'ChevronRight' ) . '<span class="sr-only">' . esc_html__( 'قبلی', 'sharjban' ) . '</span>',
			'next_text' => sharjban_icon( 'ChevronLeft' ) . '<span class="sr-only">' . esc_html__( 'بعدی', 'sharjban' ) . '</span>',
		)
	);
	if ( ! $links ) {
		return;
	}
	echo '<nav class="mt-12 flex flex-wrap items-center justify-center gap-2" aria-label="' . esc_attr__( 'صفحه‌بندی', 'sharjban' ) . '">';
	foreach ( $links as $link ) {
		$is_current = false !== strpos( $link, 'current' );
		$cls        = $is_current ? 'grid h-11 min-w-[44px] place-items-center rounded-full bg-brand-800 px-3 font-bold text-white' : 'grid h-11 min-w-[44px] place-items-center rounded-full bg-white px-3 font-bold text-brand-800 ring-1 ring-line transition hover:ring-brand-800';
		$link       = preg_replace( '/class="[^"]*"/', 'class="' . $cls . '"', $link, 1 );
		echo sharjban_fa_digits_html( $link ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
	echo '</nav>';
}

/**
 * تبدیل ارقام متن (نه داخل تگ‌ها) به فارسی.
 */
function sharjban_fa_digits_html( $html ) {
	return preg_replace_callback( '/>([^<]*)</', static fn( $m ) => '>' . sharjban_fa_digits( $m[1] ) . '<', $html );
}

/**
 * آواتار حرف اول نام (بدون درخواست به Gravatar که در ایران اغلب در دسترس نیست).
 */
function sharjban_avatar( $name, $class = 'h-9 w-9 rounded-xl' ) {
	$letter = function_exists( 'mb_substr' ) ? mb_substr( trim( (string) $name ), 0, 1 ) : substr( trim( (string) $name ), 0, 1 );
	return '<span class="grid shrink-0 place-items-center bg-brand-800 font-bold text-lime ' . esc_attr( $class ) . '" aria-hidden="true">' . esc_html( $letter ? $letter : '؟' ) . '</span>';
}

/**
 * دکمه‌های اشتراک‌گذاری نوشته.
 */
function sharjban_share_links() {
	$url   = rawurlencode( get_permalink() );
	$title = rawurlencode( get_the_title() );
	$items = array(
		array( 'تلگرام', 'https://t.me/share/url?url=' . $url . '&text=' . $title, 'Send' ),
		array( 'واتساپ', 'https://wa.me/?text=' . $title . '%20' . $url, 'MessageCircle' ),
		array( 'لینکدین', 'https://www.linkedin.com/sharing/share-offsite/?url=' . $url, 'Share2' ),
	);
	echo '<div class="flex items-center gap-2"><span class="text-[14px] font-semibold text-brand-800">' . esc_html__( 'اشتراک‌گذاری:', 'sharjban' ) . '</span>';
	foreach ( $items as $item ) {
		echo '<a href="' . esc_url( $item[1] ) . '" target="_blank" rel="noopener" title="' . esc_attr( $item[0] ) . '" aria-label="' . esc_attr( $item[0] ) . '" class="grid h-10 w-10 place-items-center rounded-full bg-cream text-brand-800 ring-1 ring-line transition hover:bg-lime hover:ring-lime">' . sharjban_icon( $item[2] ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
	echo '</div>';
}

if ( ! function_exists( 'sharjban_comment' ) ) :
/**
 * نمایش هر دیدگاه.
 */
function sharjban_comment( $comment, $args, $depth ) {
	?>
	<li id="comment-<?php comment_ID(); ?>" <?php comment_class( 'list-none' ); ?>>
		<article class="rounded-3xl border border-line bg-white p-5">
			<header class="flex items-center gap-3">
				<?php echo sharjban_avatar( get_comment_author( $comment ), 'h-11 w-11 rounded-full' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<div class="flex-1">
					<div class="font-bold text-brand-800"><?php comment_author(); ?></div>
					<div class="text-[12px] text-muted"><?php echo esc_html( sharjban_jdate( get_comment_time( 'U', true ) ) ); ?></div>
				</div>
				<?php
				comment_reply_link(
					array_merge(
						$args,
						array(
							'depth'     => $depth,
							'max_depth' => $args['max_depth'],
							'before'    => '<span class="text-[13px] font-semibold text-brand-800">',
							'after'     => '</span>',
						)
					)
				);
				?>
			</header>
			<?php if ( '0' === $comment->comment_approved ) : ?>
				<p class="mt-3 rounded-2xl bg-lime/30 px-3 py-2 text-[13px] text-brand-900"><?php esc_html_e( 'دیدگاه شما پس از بررسی منتشر می‌شود.', 'sharjban' ); ?></p>
			<?php endif; ?>
			<div class="prose-sb mt-3 text-[15px]"><?php comment_text(); ?></div>
		</article>
	<?php
}
endif;
