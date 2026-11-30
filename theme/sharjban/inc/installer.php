<?php
/**
 * راه‌اندازی خودکار پس از فعال‌سازی قالب:
 * ساخت برگه‌ها، تنظیم صفحه اصلی و وبلاگ، پیوندهای یکتا و نوشته‌های نمونه.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'after_switch_theme',
	static function () {
		$first = ! get_option( 'sharjban_setup_done' );
		sharjban_run_setup( $first );
		set_transient( 'sharjban_setup_notice', 1, 60 );
	}
);

/**
 * نسخه طراحی/ساختار قالب. با هر نسخه جدید قالب که صفحه یا ساختار تازه‌ای دارد افزایش می‌یابد
 * تا پس از «جایگزینی قالب» هم صفحات و تنظیمات جاافتاده خودکار ساخته شوند.
 */
define( 'SHARJBAN_SETUP_VERSION', 3 );

add_action(
	'admin_init',
	static function () {
		if ( (int) get_option( 'sharjban_setup_version' ) < SHARJBAN_SETUP_VERSION && current_user_can( 'manage_options' ) ) {
			sharjban_run_setup( ! get_option( 'sharjban_setup_done' ) );
			set_transient( 'sharjban_setup_notice', 1, 60 );
		}
	}
);

/**
 * ساخت یا بازیابی یک برگه.
 */
function sharjban_ensure_page( $slug, $title, $key = '' ) {
	$page = get_page_by_path( $slug, OBJECT, 'page' );
	if ( $page && 'trash' !== $page->post_status ) {
		$id = (int) $page->ID;
		if ( 'publish' !== $page->post_status ) {
			wp_update_post( array( 'ID' => $id, 'post_status' => 'publish' ) );
		}
	} else {
		$id = (int) wp_insert_post(
			array(
				'post_type'      => 'page',
				'post_status'    => 'publish',
				'post_title'     => $title,
				'post_name'      => $slug,
				'post_content'   => '',
				'comment_status' => 'closed',
			)
		);
	}
	if ( $id && $key ) {
		update_post_meta( $id, '_sharjban_page_key', $key );
	}
	return $id;
}

/**
 * افزودن یک تصویر قالب به کتابخانه رسانه (یک‌بار برای هر تصویر).
 */
function sharjban_import_image( $file ) {
	$map = get_option( 'sharjban_media', array() );
	if ( ! empty( $map[ $file ] ) && get_post( $map[ $file ] ) ) {
		return (int) $map[ $file ];
	}
	$path = SHARJBAN_DIR . '/assets/images/' . $file;
	if ( ! file_exists( $path ) ) {
		return 0;
	}
	$upload = wp_upload_bits( $file, null, file_get_contents( $path ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	if ( ! empty( $upload['error'] ) ) {
		return 0;
	}
	require_once ABSPATH . 'wp-admin/includes/image.php';
	$type = wp_check_filetype( $upload['file'] );
	$id   = wp_insert_attachment(
		array(
			'post_mime_type' => $type['type'] ? $type['type'] : 'image/jpeg',
			'post_title'     => sanitize_title( pathinfo( $file, PATHINFO_FILENAME ) ),
			'post_status'    => 'inherit',
		),
		$upload['file']
	);
	if ( $id && ! is_wp_error( $id ) ) {
		wp_update_attachment_metadata( $id, wp_generate_attachment_metadata( $id, $upload['file'] ) );
		$map[ $file ] = $id;
		update_option( 'sharjban_media', $map, false );
		return (int) $id;
	}
	return 0;
}

/**
 * نوشته‌های نمونه وبلاگ (فقط اگر سایت هنوز نوشته واقعی ندارد).
 */
function sharjban_import_sample_posts() {
	$file = SHARJBAN_DIR . '/parts/sample-posts.json';
	if ( ! file_exists( $file ) ) {
		return 0;
	}
	$existing = get_posts(
		array(
			'post_type'      => 'post',
			'post_status'    => array( 'publish', 'draft', 'future' ),
			'posts_per_page' => 5,
			'fields'         => 'ids',
		)
	);
	$hello = get_page_by_path( 'hello-world', OBJECT, 'post' );
	if ( count( $existing ) > ( $hello ? 1 : 0 ) ) {
		return 0;
	}
	if ( $hello && $hello->post_modified === $hello->post_date ) {
		wp_trash_post( $hello->ID );
	}
	$sample_page = get_page_by_path( 'sample-page', OBJECT, 'page' );
	if ( $sample_page && $sample_page->post_modified === $sample_page->post_date ) {
		wp_trash_post( $sample_page->ID );
	}

	$posts = (array) json_decode( file_get_contents( $file ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	$count = 0;
	foreach ( array_reverse( $posts ) as $i => $item ) {
		$term = term_exists( $item['tag'], 'category' );
		if ( ! $term ) {
			$term = wp_insert_term( $item['tag'], 'category' );
		}
		$cat_id  = is_array( $term ) ? (int) $term['term_id'] : (int) $term;
		$content = '';
		foreach ( $item['paragraphs'] as $p ) {
			$content .= "<!-- wp:paragraph -->\n<p>" . esc_html( $p ) . "</p>\n<!-- /wp:paragraph -->\n\n";
		}
		$id = wp_insert_post(
			array(
				'post_type'     => 'post',
				'post_status'   => 'publish',
				'post_title'    => $item['title'],
				'post_content'  => $content,
				'post_excerpt'  => wp_trim_words( $item['paragraphs'][0], 30, '…' ),
				'post_category' => array( $cat_id ),
				'post_date'     => gmdate( 'Y-m-d H:i:s', time() - ( count( $posts ) - $i ) * DAY_IN_SECONDS * 3 + (int) ( (float) get_option( 'gmt_offset' ) * HOUR_IN_SECONDS ) ),
			)
		);
		if ( $id && ! is_wp_error( $id ) ) {
			$img = sharjban_import_image( $item['image'] );
			if ( $img ) {
				set_post_thumbnail( $id, $img );
			}
			update_post_meta( $id, '_sharjban_sample', 1 );
			++$count;
		}
	}
	// دسته پیش‌فرض «دسته‌بندی نشده» را به «عمومی» تغییر نام می‌دهیم
	$default = get_term( (int) get_option( 'default_category' ), 'category' );
	if ( $default && ! is_wp_error( $default ) && in_array( $default->slug, array( 'uncategorized', '%d8%af%d8%b3%d8%aa%d9%87%e2%80%8c%d8%a8%d9%86%d8%af%db%8c-%d9%86%d8%b4%d8%af%d9%87' ), true ) ) {
		wp_update_term( $default->term_id, 'category', array( 'name' => 'عمومی', 'slug' => 'general' ) );
	}
	return $count;
}

/**
 * اجرای کامل راه‌اندازی. بدون ایجاد مورد تکراری قابل اجرای دوباره است.
 */
function sharjban_run_setup( $with_samples = true ) {
	$ids = array();
	foreach ( sharjban_pages() as $key => $page ) {
		$ids[ $key ] = sharjban_ensure_page( $page['slug'], $page['name'], $key );
	}
	$blog_id = sharjban_ensure_page( 'blog', 'وبلاگ' );
	update_option( 'sharjban_page_ids', $ids );

	// طراحی صفحات به‌صورت صفحه المنتوری (اگر قبلاً طراحی نشده باشند)
	foreach ( $ids as $key => $page_id ) {
		sharjban_apply_layout( $page_id, $key );
	}
	// المنتور رنگ‌ها و فونت‌های پیش‌فرض خودش را روی ویجت‌ها اعمال نکند
	if ( false === get_option( 'elementor_disable_color_schemes' ) ) {
		update_option( 'elementor_disable_color_schemes', 'yes' );
	}
	if ( false === get_option( 'elementor_disable_typography_schemes' ) ) {
		update_option( 'elementor_disable_typography_schemes', 'yes' );
	}

	if ( ! empty( $ids['home'] ) && ( $with_samples || ! (int) get_option( 'page_on_front' ) ) ) {
		update_option( 'show_on_front', 'page' );
		update_option( 'page_on_front', $ids['home'] );
	}
	if ( $with_samples || ! (int) get_option( 'page_for_posts' ) ) {
		update_option( 'page_for_posts', $blog_id );
	}

	if ( '' === get_option( 'permalink_structure' ) ) {
		update_option( 'permalink_structure', '/%postname%/' );
	}
	$tagline = get_option( 'blogdescription' );
	if ( '' === $tagline || in_array( $tagline, array( 'Just another WordPress site', 'یک سایت دیگر با وردپرس', 'یک سایت وردپرسی دیگر' ), true ) ) {
		update_option( 'blogdescription', 'نرم‌افزار مدیریت ساختمان و شارژ آپارتمان' );
	}

	if ( $with_samples ) {
		sharjban_import_sample_posts();
	}
	if ( false === get_option( 'sharjban_settings' ) ) {
		update_option( 'sharjban_settings', sharjban_settings_defaults(), false );
	}
	if ( ! get_role( 'sharjban_customer' ) ) {
		add_role( 'sharjban_customer', 'مشتری شارژبان', array( 'read' => true ) );
	}
	do_action( 'sharjban_setup', $ids, $with_samples );
	flush_rewrite_rules();
	update_option( 'sharjban_setup_done', time() );
	update_option( 'sharjban_setup_version', SHARJBAN_SETUP_VERSION );
}

// پیام پس از فعال‌سازی
add_action(
	'admin_notices',
	static function () {
		if ( ! get_transient( 'sharjban_setup_notice' ) ) {
			return;
		}
		delete_transient( 'sharjban_setup_notice' );
		printf(
			'<div class="notice notice-success is-dismissible"><p><strong>%s</strong> %s <a href="%s" target="_blank">%s</a> · <a href="%s">%s</a></p></div>',
			esc_html__( 'قالب شارژبان آماده است.', 'sharjban' ),
			esc_html__( 'برگه‌ها، صفحه اصلی، وبلاگ و نوشته‌های نمونه ساخته شدند.', 'sharjban' ),
			esc_url( home_url( '/' ) ),
			esc_html__( 'مشاهده سایت', 'sharjban' ),
			esc_url( admin_url( 'customize.php?autofocus[panel]=sharjban' ) ),
			esc_html__( 'ویرایش اطلاعات تماس', 'sharjban' )
		);
	}
);

// صفحه «نمایش › راه‌اندازی شارژبان»
add_action(
	'admin_menu',
	static function () {
		// صفحه «صفحات سایت» زیر منوی شارژبان ثبت می‌شود (inc/commerce/admin.php)
	}
);

/**
 * محتوای صفحه راه‌اندازی.
 */
function sharjban_setup_page() {
	if ( isset( $_POST['sharjban_reset'] ) && check_admin_referer( 'sharjban_rerun' ) ) {
		$reset_key = sanitize_key( wp_unslash( $_POST['sharjban_reset'] ) );
		$reset_id  = sharjban_page_id( $reset_key );
		if ( $reset_id && sharjban_apply_layout( $reset_id, $reset_key, true ) ) {
			echo '<div class="notice notice-success"><p>' . esc_html__( 'طراحی این صفحه به حالت اولیه قالب برگشت.', 'sharjban' ) . '</p></div>';
		}
	}
	if ( isset( $_POST['sharjban_rerun'] ) && check_admin_referer( 'sharjban_rerun' ) ) {
		sharjban_run_setup( ! empty( $_POST['sharjban_samples'] ) );
		echo '<div class="notice notice-success"><p>' . esc_html__( 'راه‌اندازی دوباره انجام شد؛ برگه‌های جاافتاده ساخته شدند.', 'sharjban' ) . '</p></div>';
	}
	echo '<div class="wrap"><h1>' . esc_html__( 'صفحات سایت', 'sharjban' ) . '</h1>';
	echo '<p>' . esc_html__( 'همه صفحات زیر با ویجت‌های شارژبان در المنتور ساخته شده‌اند و هر متن، تصویر، دکمه و بخش آن‌ها از داخل المنتور قابل ویرایش است. ویجت‌ها در پنل المنتور زیر گروه «شارژبان» قرار دارند.', 'sharjban' ) . '</p>';
	if ( ! did_action( 'elementor/loaded' ) ) {
		echo '<div class="notice notice-warning inline"><p>' . esc_html__( 'برای ویرایش صفحات، افزونه رایگان Elementor را نصب و فعال کنید. تا آن زمان، قالب خودش همین صفحات را نمایش می‌دهد.', 'sharjban' ) . ' <a href="' . esc_url( admin_url( 'plugin-install.php?s=elementor&tab=search&type=term' ) ) . '">' . esc_html__( 'نصب المنتور', 'sharjban' ) . '</a></p></div>';
	}
	echo '<table class="widefat striped" style="max-width:820px"><thead><tr><th>' . esc_html__( 'صفحه', 'sharjban' ) . '</th><th>' . esc_html__( 'وضعیت', 'sharjban' ) . '</th><th></th></tr></thead><tbody>';
	foreach ( sharjban_pages() as $key => $page ) {
		$id = sharjban_page_id( $key );
		echo '<tr><td>' . esc_html( $page['name'] ) . '</td><td>' . ( $id ? '✅' : '⚠️ ' . esc_html__( 'ساخته نشده', 'sharjban' ) ) . '</td><td>';
		if ( $id ) {
			echo '<a href="' . esc_url( get_permalink( $id ) ) . '" target="_blank">' . esc_html__( 'مشاهده', 'sharjban' ) . '</a>';
			if ( did_action( 'elementor/loaded' ) ) {
				echo ' · <a href="' . esc_url( admin_url( 'post.php?post=' . $id . '&action=elementor' ) ) . '"><strong>' . esc_html__( 'ویرایش با المنتور', 'sharjban' ) . '</strong></a>';
			} else {
				echo ' · <a href="' . esc_url( get_edit_post_link( $id ) ) . '">' . esc_html__( 'ویرایش', 'sharjban' ) . '</a>';
			}
			echo ' · <form method="post" style="display:inline" onsubmit="return confirm(\'' . esc_js( __( 'تغییرات این صفحه پاک و طراحی اولیه قالب جایگزین شود؟', 'sharjban' ) ) . '\')">';
			wp_nonce_field( 'sharjban_rerun' );
			echo '<button type="submit" name="sharjban_reset" value="' . esc_attr( $key ) . '" class="button-link">' . esc_html__( 'بازگشت به طراحی اولیه', 'sharjban' ) . '</button></form>';
		}
		echo '</td></tr>';
	}
	echo '</tbody></table>';
	echo '<form method="post" style="margin-top:20px">';
	wp_nonce_field( 'sharjban_rerun' );
	echo '<label><input type="checkbox" name="sharjban_samples" value="1"> ' . esc_html__( 'نوشته‌های نمونه وبلاگ هم ساخته شوند (فقط اگر وبلاگ خالی باشد)', 'sharjban' ) . '</label><br><br>';
	submit_button( __( 'اجرای دوباره راه‌اندازی', 'sharjban' ), 'primary', 'sharjban_rerun', false );
	echo ' <a class="button" href="' . esc_url( admin_url( 'customize.php?autofocus[panel]=sharjban' ) ) . '">' . esc_html__( 'تنظیمات تماس و لینک‌ها', 'sharjban' ) . '</a>';
	echo '</form></div>';
}

// نمایش برچسب «صفحه آماده شارژبان» در فهرست برگه‌ها
add_filter(
	'display_post_states',
	static function ( $states, $post ) {
		if ( 'page' === $post->post_type && get_post_meta( $post->ID, '_sharjban_page_key', true ) ) {
			$states['sharjban'] = __( 'صفحه آماده شارژبان', 'sharjban' );
		}
		return $states;
	},
	10,
	2
);

/**
 * جایگزینی تصاویر داخل قالب با نسخه کتابخانه رسانه (تا در المنتور قابل تعویض باشند).
 */
function sharjban_localize_media( $value ) {
	if ( ! is_array( $value ) ) {
		return $value;
	}
	if ( array_key_exists( 'url', $value ) && array_key_exists( 'id', $value ) && is_string( $value['url'] ) ) {
		$base = SHARJBAN_URI . '/assets/images/';
		if ( 0 === strpos( $value['url'], $base ) ) {
			$id = sharjban_import_image( substr( $value['url'], strlen( $base ) ) );
			if ( $id ) {
				return array( 'url' => wp_get_attachment_url( $id ), 'id' => $id );
			}
		}
		return $value;
	}
	foreach ( $value as $k => $v ) {
		$value[ $k ] = sharjban_localize_media( $v );
	}
	return $value;
}

/**
 * شناسه تصادفی عنصر المنتور.
 */
function sharjban_el_id() {
	return substr( md5( uniqid( '', true ) . wp_rand() ), 0, 7 );
}

/**
 * ساخت داده المنتور یک صفحه از روی طرح آن.
 */
function sharjban_build_elementor_data( $key, $import_media = true ) {
	$layouts = sharjban_layouts();
	$data    = array();
	foreach ( isset( $layouts[ $key ] ) ? $layouts[ $key ] : array() as $row ) {
		list( $widget, $settings ) = $row;
		$block = sharjban_block( $widget );
		if ( ! $block ) {
			continue;
		}
		// همه تنظیمات (پیش‌فرض + طرح صفحه) ذخیره می‌شوند تا تصاویر هم وارد کتابخانه رسانه شوند
		$settings = array_merge( $block->defaults(), $block->normalize_settings( $settings ) );
		if ( $import_media ) {
			$settings = sharjban_localize_media( $settings );
		}
		$data[] = array(
			'id'       => sharjban_el_id(),
			'elType'   => 'section',
			'isInner'  => false,
			'settings' => array(
				'layout'  => 'full_width',
				'gap'     => 'no',
				'padding' => array( 'unit' => 'px', 'top' => '0', 'right' => '0', 'bottom' => '0', 'left' => '0', 'isLinked' => true ),
			),
			'elements' => array(
				array(
					'id'       => sharjban_el_id(),
					'elType'   => 'column',
					'isInner'  => false,
					'settings' => array( '_column_size' => 100, '_inline_size' => null ),
					'elements' => array(
						array(
							'id'         => sharjban_el_id(),
							'elType'     => 'widget',
							'widgetType' => $widget,
							'settings'   => (object) $settings,
							'elements'   => array(),
						),
					),
				),
			),
		);
	}
	return $data;
}

/**
 * ذخیره طراحی پیش‌فرض یک صفحه به‌صورت صفحه المنتوری.
 */
function sharjban_apply_layout( $page_id, $key, $force = false ) {
	if ( ! $force && get_post_meta( $page_id, '_elementor_data', true ) ) {
		return false;
	}
	$data = sharjban_build_elementor_data( $key );
	if ( ! $data ) {
		return false;
	}
	update_post_meta( $page_id, '_elementor_edit_mode', 'builder' );
	update_post_meta( $page_id, '_elementor_template_type', 'wp-page' );
	update_post_meta( $page_id, '_elementor_version', defined( 'ELEMENTOR_VERSION' ) ? ELEMENTOR_VERSION : '3.25.0' );
	update_post_meta( $page_id, '_elementor_data', wp_slash( wp_json_encode( $data ) ) );
	delete_post_meta( $page_id, '_elementor_css' );
	if ( class_exists( '\Elementor\Plugin' ) && isset( \Elementor\Plugin::$instance->files_manager ) ) {
		\Elementor\Plugin::$instance->files_manager->clear_cache();
	}
	return true;
}
