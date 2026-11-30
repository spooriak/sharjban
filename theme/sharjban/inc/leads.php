<?php
/**
 * ذخیره درخواست‌های مشاوره (فرم‌های سایت) در پیشخوان و ارسال ایمیل.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	static function () {
		register_post_type(
			'sharjban_lead',
			array(
				'labels'          => array(
					'name'          => __( 'درخواست‌های مشاوره', 'sharjban' ),
					'singular_name' => __( 'درخواست مشاوره', 'sharjban' ),
					'menu_name'     => __( 'درخواست‌های مشاوره', 'sharjban' ),
					'edit_item'     => __( 'جزئیات درخواست', 'sharjban' ),
					'search_items'  => __( 'جستجوی درخواست‌ها', 'sharjban' ),
					'not_found'     => __( 'هنوز درخواستی ثبت نشده است.', 'sharjban' ),
				),
				'public'          => false,
				'show_ui'         => true,
				'show_in_menu'    => 'sharjban',
				'supports'        => array( 'title' ),
				'capability_type' => 'post',
				'capabilities'    => array( 'create_posts' => 'do_not_allow' ),
				'map_meta_cap'    => true,
			)
		);
	}
);

/**
 * فیلدهای قابل دریافت از فرم‌ها.
 */
function sharjban_lead_fields() {
	return array(
		'name'       => __( 'نام', 'sharjban' ),
		'phone'      => __( 'شماره تماس', 'sharjban' ),
		'unitCount'  => __( 'تعداد واحد', 'sharjban' ),
		'cityName'   => __( 'شهر', 'sharjban' ),
		'challenges' => __( 'چالش‌ها', 'sharjban' ),
		'time'       => __( 'زمان مناسب تماس', 'sharjban' ),
		'referral'   => __( 'نحوه آشنایی', 'sharjban' ),
		'source'     => __( 'فرم', 'sharjban' ),
	);
}

add_action(
	'rest_api_init',
	static function () {
		register_rest_route(
			'sharjban/v1',
			'/lead',
			array(
				'methods'             => 'POST',
				'permission_callback' => '__return_true',
				'callback'            => 'sharjban_rest_create_lead',
			)
		);
	}
);

/**
 * ثبت درخواست جدید.
 */
function sharjban_rest_create_lead( WP_REST_Request $request ) {
	$data = array();
	foreach ( array_keys( sharjban_lead_fields() ) as $field ) {
		$data[ $field ] = mb_substr( sanitize_text_field( (string) $request->get_param( $field ) ), 0, 300 );
	}
	$phone = preg_replace( '/[^0-9+]/', '', sharjban_en_digits( $data['phone'] ) );
	if ( '' === $data['name'] || strlen( $phone ) < 8 ) {
		return new WP_Error( 'sharjban_invalid', __( 'نام و شماره تماس را درست وارد کنید.', 'sharjban' ), array( 'status' => 400 ) );
	}

	// محدودیت ساده: حداکثر ۵ درخواست در ۱۰ دقیقه از هر IP
	$ip_key = 'sharjban_lead_' . md5( isset( $_SERVER['REMOTE_ADDR'] ) ? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) ) : '' );
	$count  = (int) get_transient( $ip_key );
	if ( $count >= 5 ) {
		return new WP_Error( 'sharjban_rate', __( 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.', 'sharjban' ), array( 'status' => 429 ) );
	}
	set_transient( $ip_key, $count + 1, 10 * MINUTE_IN_SECONDS );

	$post_id = wp_insert_post(
		array(
			'post_type'   => 'sharjban_lead',
			'post_status' => 'publish',
			'post_title'  => $data['name'] . ' — ' . $data['phone'],
		),
		true
	);
	if ( is_wp_error( $post_id ) ) {
		return new WP_Error( 'sharjban_save', __( 'ذخیره درخواست انجام نشد.', 'sharjban' ), array( 'status' => 500 ) );
	}
	foreach ( $data as $field => $value ) {
		update_post_meta( $post_id, '_sharjban_' . $field, $value );
	}

	$to = sharjban_opt( 'lead_email' );
	$to = is_email( $to ) ? $to : sharjban_admin_email();
	$lines = array();
	foreach ( sharjban_lead_fields() as $field => $label ) {
		if ( '' !== $data[ $field ] ) {
			$lines[] = $label . ': ' . $data[ $field ];
		}
	}
	$lines[] = '';
	$lines[] = admin_url( 'edit.php?post_type=sharjban_lead' );
	$rows = array();
	foreach ( sharjban_lead_fields() as $field => $label ) {
		if ( '' !== $data[ $field ] ) {
			$rows[] = array( $label, $data[ $field ] );
		}
	}
	sharjban_mail( $to, sprintf( /* translators: %s: name */ __( 'درخواست مشاوره جدید: %s', 'sharjban' ), $data['name'] ), __( 'درخواست مشاوره جدید', 'sharjban' ), $rows, array( __( 'مشاهده در پیشخوان', 'sharjban' ), admin_url( 'edit.php?post_type=sharjban_lead' ) ) );

	return rest_ensure_response( array( 'ok' => true ) );
}

// ستون‌های فهرست درخواست‌ها در پیشخوان
add_filter(
	'manage_sharjban_lead_posts_columns',
	static function ( $columns ) {
		return array(
			'cb'                 => $columns['cb'],
			'title'              => __( 'نام و شماره', 'sharjban' ),
			'sharjban_units'     => __( 'تعداد واحد', 'sharjban' ),
			'sharjban_city'      => __( 'شهر', 'sharjban' ),
			'sharjban_source'    => __( 'فرم', 'sharjban' ),
			'date'               => __( 'تاریخ', 'sharjban' ),
		);
	}
);

add_action(
	'manage_sharjban_lead_posts_custom_column',
	static function ( $column, $post_id ) {
		$map = array( 'sharjban_units' => 'unitCount', 'sharjban_city' => 'cityName', 'sharjban_source' => 'source' );
		if ( isset( $map[ $column ] ) ) {
			echo esc_html( get_post_meta( $post_id, '_sharjban_' . $map[ $column ], true ) );
		}
	},
	10,
	2
);

// نمایش جزئیات درخواست در صفحه ویرایش
add_action(
	'add_meta_boxes_sharjban_lead',
	static function () {
		add_meta_box(
			'sharjban_lead_details',
			__( 'جزئیات درخواست', 'sharjban' ),
			static function ( $post ) {
				echo '<table class="widefat striped"><tbody>';
				foreach ( sharjban_lead_fields() as $field => $label ) {
					$value = get_post_meta( $post->ID, '_sharjban_' . $field, true );
					if ( '' === $value ) {
						continue;
					}
					if ( 'phone' === $field ) {
						$value = '<a href="tel:' . esc_attr( preg_replace( '/[^0-9+]/', '', sharjban_en_digits( $value ) ) ) . '">' . esc_html( $value ) . '</a>';
					} else {
						$value = esc_html( $value );
					}
					echo '<tr><th style="width:180px">' . esc_html( $label ) . '</th><td>' . $value . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</tbody></table>';
			},
			'sharjban_lead',
			'normal',
			'high'
		);
	}
);
