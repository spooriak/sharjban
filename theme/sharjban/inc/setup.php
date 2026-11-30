<?php
/**
 * تنظیمات پایه قالب، فایل‌های CSS/JS و متادیتای صفحات.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'after_setup_theme',
	static function () {
		load_theme_textdomain( 'sharjban', SHARJBAN_DIR . '/languages' );
		add_theme_support( 'title-tag' );
		add_theme_support( 'automatic-feed-links' );
		add_theme_support( 'post-thumbnails' );
		add_theme_support( 'responsive-embeds' );
		add_theme_support( 'align-wide' );
		add_theme_support( 'wp-block-styles' );
		add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script', 'navigation-widgets' ) );
		add_image_size( 'sharjban-card', 800, 500, true );
		add_image_size( 'sharjban-wide', 1600, 800, true );
		$GLOBALS['content_width'] = 760;
	}
);

add_action(
	'wp_enqueue_scripts',
	static function () {
		$ver = SHARJBAN_VERSION . '-' . filemtime( SHARJBAN_DIR . '/assets/styles.css' );
		wp_enqueue_style( 'sharjban', SHARJBAN_URI . '/assets/styles.css', array(), $ver );
		wp_enqueue_script( 'sharjban', SHARJBAN_URI . '/assets/app.js', array(), $ver, true );

		$current = sharjban_current();
		$config  = array(
			'page'   => $current['page'],
			'links'  => sharjban_links(),
			'assets' => SHARJBAN_URI . '/assets',
			'opt'    => sharjban_opts(),
			'rest'   => esc_url_raw( rest_url() ),
			'user'   => function_exists( 'sharjban_user_public' ) ? sharjban_user_public() : null,
			'nonce'  => is_user_logged_in() ? wp_create_nonce( 'wp_rest' ) : '',
		);
		wp_add_inline_script( 'sharjban', 'window.__SB__=' . wp_json_encode( $config ) . ';', 'before' );

		if ( is_singular() && comments_open() && get_option( 'thread_comments' ) ) {
			wp_enqueue_script( 'comment-reply' );
		}
	}
);

// کلاس js روی <html> برای انیمیشن‌های ورود (فقط وقتی جاوااسکریپت فعال است)
add_action(
	'wp_head',
	static function () {
		echo "<script>document.documentElement.classList.add('js');</script>\n";
		echo '<meta name="theme-color" content="#163b35">' . "\n";
		if ( ! has_site_icon() ) {
			echo '<link rel="icon" href="' . esc_url( SHARJBAN_URI . '/assets/favicon.svg' ) . '" type="image/svg+xml">' . "\n";
		}
	},
	1
);

/**
 * آیا یک افزونه سئو فعال است؟ (در این صورت قالب متای توضیحات را چاپ نمی‌کند)
 */
function sharjban_seo_plugin_active() {
	return defined( 'WPSEO_VERSION' ) || class_exists( 'RankMath' ) || defined( 'AIOSEO_VERSION' ) || defined( 'SEOPRESS_VERSION' );
}

// عنوان و توضیحات سئوی صفحات آماده
add_filter(
	'pre_get_document_title',
	static function ( $title ) {
		if ( sharjban_seo_plugin_active() ) {
			return $title;
		}
		$current = sharjban_current();
		$pages   = sharjban_pages();
		if ( $current['page'] && isset( $pages[ $current['page'] ] ) ) {
			$title = $pages[ $current['page'] ]['title'];
			if ( 'home' === $current['page'] ) {
				return get_bloginfo( 'name' ) . ' | ' . trim( preg_replace( '/^[^|]*\|/u', '', $title ) );
			}
			return preg_replace( '/\s*\|\s*شارژبان$/u', '', $title ) . ' | ' . get_bloginfo( 'name' );
		}
		return $title;
	}
);

add_action(
	'wp_head',
	static function () {
		if ( sharjban_seo_plugin_active() ) {
			return;
		}
		$current = sharjban_current();
		$pages   = sharjban_pages();
		$desc    = '';
		if ( $current['page'] && isset( $pages[ $current['page'] ] ) ) {
			$desc = $pages[ $current['page'] ]['description'];
		} elseif ( is_singular() ) {
			$desc = wp_strip_all_tags( get_the_excerpt() );
		} elseif ( is_category() || is_tag() ) {
			$desc = wp_strip_all_tags( term_description() );
		}
		if ( $desc ) {
			echo '<meta name="description" content="' . esc_attr( wp_trim_words( $desc, 40, '…' ) ) . '">' . "\n";
			echo '<meta property="og:description" content="' . esc_attr( wp_trim_words( $desc, 40, '…' ) ) . '">' . "\n";
		}
		echo '<meta property="og:title" content="' . esc_attr( wp_get_document_title() ) . '">' . "\n";
		echo '<meta property="og:locale" content="fa_IR">' . "\n";
		if ( is_singular() && has_post_thumbnail() ) {
			echo '<meta property="og:image" content="' . esc_url( get_the_post_thumbnail_url( null, 'sharjban-wide' ) ) . '">' . "\n";
		}
	},
	2
);

// خلاصه کوتاه‌تر و بدون [...]
add_filter( 'excerpt_length', static fn() => 32 );
add_filter( 'excerpt_more', static fn() => '…' );

// آخرین نوشته‌های وبلاگ در صفحه اصلی
add_filter(
	'sharjban_slot_latest_posts',
	static function () {
		$query = new WP_Query(
			array(
				'posts_per_page'      => 3,
				'ignore_sticky_posts' => true,
				'no_found_rows'       => true,
			)
		);
		ob_start();
		if ( $query->have_posts() ) {
			while ( $query->have_posts() ) {
				$query->the_post();
				get_template_part( 'template-parts/post-card' );
			}
			wp_reset_postdata();
		} else {
			echo '<p class="rounded-3xl border border-dashed border-line p-8 text-center text-muted md:col-span-3">' . esc_html__( 'به‌زودی نوشته‌های تازه در وبلاگ منتشر می‌شود.', 'sharjban' ) . '</p>';
		}
		return ob_get_clean();
	}
);

// کلاس‌های بدنه
add_filter(
	'body_class',
	static function ( $classes ) {
		$current   = sharjban_current();
		$classes[] = 'sharjban';
		$classes[] = 'sb-' . $current['nav'];
		return $classes;
	}
);

// سایت فارسی است: حتی اگر زبان وردپرس انگلیسی باشد، بخش عمومی سایت راست‌چین و فارسی نمایش داده شود.
add_action(
	'init',
	static function () {
		if ( ! is_admin() && isset( $GLOBALS['wp_locale'] ) ) {
			$GLOBALS['wp_locale']->text_direction = 'rtl';
		}
	}
);
add_filter(
	'language_attributes',
	static function ( $output, $doctype ) {
		if ( is_admin() || 'html' !== $doctype ) {
			return $output;
		}
		return 'dir="rtl" lang="fa-IR"';
	},
	10,
	2
);
