<?php
/**
 * تنظیمات قالب در «نمایش › سفارشی‌سازی».
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'customize_register',
	static function ( WP_Customize_Manager $wp_customize ) {
		$wp_customize->add_panel(
			'sharjban',
			array(
				'title'    => __( 'تنظیمات شارژبان', 'sharjban' ),
				'priority' => 30,
			)
		);

		$sections = array(
			'sharjban_contact' => array(
				'title'  => __( 'اطلاعات تماس', 'sharjban' ),
				'fields' => array(
					'phone'   => __( 'شماره تماس', 'sharjban' ),
					'email'   => __( 'ایمیل', 'sharjban' ),
					'address' => __( 'آدرس', 'sharjban' ),
					'hours'   => __( 'ساعات پاسخ‌گویی', 'sharjban' ),
				),
			),
			'sharjban_social'  => array(
				'title'  => __( 'شبکه‌های اجتماعی', 'sharjban' ),
				'fields' => array(
					'social_bale'      => __( 'لینک بله', 'sharjban' ),
					'social_telegram'  => __( 'لینک تلگرام', 'sharjban' ),
					'social_instagram' => __( 'لینک اینستاگرام', 'sharjban' ),
					'social_linkedin'  => __( 'لینک لینکدین', 'sharjban' ),
				),
			),
			'sharjban_apps'    => array(
				'title'       => __( 'اپلیکیشن و حساب کاربری', 'sharjban' ),
				'description' => __( 'وقتی وب‌اپلیکیشن شارژبان راه‌اندازی شد، آدرس ورود و ثبت‌نام را اینجا وارد کنید. اگر خالی باشد، به صفحه ورود نمونه قالب لینک می‌شود.', 'sharjban' ),
				'fields'      => array(
					'login_url'  => __( 'آدرس ورود به پنل', 'sharjban' ),
					'signup_url' => __( 'آدرس ثبت‌نام / شروع رایگان', 'sharjban' ),
					'app_apk'    => __( 'لینک دانلود مستقیم APK', 'sharjban' ),
					'app_bazaar' => __( 'لینک کافه‌بازار', 'sharjban' ),
					'app_myket'  => __( 'لینک مایکت', 'sharjban' ),
					'app_pwa'    => __( 'لینک وب‌اپلیکیشن (PWA)', 'sharjban' ),
				),
			),
			'sharjban_leads'   => array(
				'title'       => __( 'فرم‌های مشاوره', 'sharjban' ),
				'description' => __( 'درخواست‌های مشاوره در منوی «درخواست‌های مشاوره» پیشخوان ذخیره می‌شوند و یک ایمیل اطلاع‌رسانی هم ارسال می‌شود.', 'sharjban' ),
				'fields'      => array(
					'lead_email' => __( 'ایمیل دریافت درخواست‌ها (خالی = ایمیل مدیر سایت)', 'sharjban' ),
				),
			),
		);

		$defaults = sharjban_option_defaults();
		$priority = 10;
		foreach ( $sections as $section_id => $section ) {
			$wp_customize->add_section(
				$section_id,
				array(
					'title'       => $section['title'],
					'description' => isset( $section['description'] ) ? $section['description'] : '',
					'panel'       => 'sharjban',
					'priority'    => $priority++,
				)
			);
			foreach ( $section['fields'] as $name => $label ) {
				$is_url   = in_array( $name, sharjban_url_options(), true );
				$is_email = in_array( $name, array( 'email', 'lead_email' ), true );
				$wp_customize->add_setting(
					'sharjban_' . $name,
					array(
						'default'           => isset( $defaults[ $name ] ) ? $defaults[ $name ] : '',
						'sanitize_callback' => $is_url ? 'esc_url_raw' : ( $is_email ? 'sanitize_email' : 'sanitize_text_field' ),
					)
				);
				$wp_customize->add_control(
					'sharjban_' . $name,
					array(
						'label'   => $label,
						'section' => $section_id,
						'type'    => $is_url ? 'url' : ( $is_email ? 'email' : 'text' ),
					)
				);
			}
		}
	}
);
