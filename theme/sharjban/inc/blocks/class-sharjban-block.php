<?php
/**
 * پایه ویجت‌های شارژبان.
 *
 * هر ویجت یک «طرح فیلد» (fields) و یک تابع نمایش (render) دارد.
 * از روی همین طرح، کنترل‌های المنتور ساخته می‌شوند و اگر المنتور فعال نباشد،
 * قالب خودش همان ویجت‌ها را با همان تنظیمات نمایش می‌دهد.
 *
 * انواع فیلد: text, textarea, wysiwyg, url, media, select, icon, switch, number, repeater
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

abstract class Sharjban_Block {

	/** شناسه ویجت (مثل sb-hero) */
	public $name = '';

	/** عنوان فارسی در پنل المنتور */
	public $title = '';

	/** آیکون پنل المنتور */
	public $icon = 'eicon-site-identity';

	/**
	 * گروه‌های فیلد: [ section_id => [ 'label' => ..., 'fields' => [ key => def ] ] ]
	 */
	abstract public function fields();

	/**
	 * خروجی HTML.
	 *
	 * @param array $s تنظیمات.
	 */
	abstract public function render( $s );

	/**
	 * مقدار پیش‌فرض یک فیلد به شکل ذخیره‌شده در المنتور.
	 */
	public static function normalize_default( $def ) {
		$value = isset( $def['default'] ) ? $def['default'] : '';
		switch ( $def['type'] ) {
			case 'media':
				return is_array( $value ) ? $value : array( 'url' => $value ? sharjban_asset_img( $value ) : '', 'id' => '' );
			case 'url':
				return is_array( $value ) ? $value : array( 'url' => $value, 'is_external' => '', 'nofollow' => '' );
			case 'repeater':
				$items = array();
				foreach ( (array) $value as $i => $item ) {
					$row = array( '_id' => substr( md5( wp_json_encode( $item ) . $i ), 0, 7 ) );
					foreach ( $def['fields'] as $k => $sub ) {
						$row[ $k ] = isset( $item[ $k ] ) ? self::normalize_value( $sub, $item[ $k ] ) : self::normalize_default( $sub );
					}
					$items[] = $row;
				}
				return $items;
			case 'switch':
				return $value ? 'yes' : '';
		}
		return $value;
	}

	/**
	 * تبدیل یک مقدار ساده (مثلاً در طرح صفحه) به شکل ذخیره‌شده.
	 */
	public static function normalize_value( $def, $value ) {
		return self::normalize_default( array_merge( $def, array( 'default' => $value ) ) );
	}

	/**
	 * همه فیلدها به‌صورت تخت.
	 */
	public function flat_fields() {
		$out = array();
		foreach ( $this->fields() as $section ) {
			$out += $section['fields'];
		}
		return $out;
	}

	/**
	 * تنظیمات پیش‌فرض کامل.
	 */
	public function defaults() {
		$out = array();
		foreach ( $this->flat_fields() as $key => $def ) {
			$out[ $key ] = self::normalize_default( $def );
		}
		return $out;
	}

	/**
	 * تبدیل تنظیمات ساده (طرح صفحه) به شکل ذخیره‌شده المنتور.
	 */
	public function normalize_settings( $settings ) {
		$fields = $this->flat_fields();
		$out    = array();
		foreach ( $settings as $key => $value ) {
			$out[ $key ] = isset( $fields[ $key ] ) ? self::normalize_value( $fields[ $key ], $value ) : $value;
		}
		return $out;
	}

	/**
	 * نمایش با ادغام پیش‌فرض‌ها.
	 */
	public function output( $settings ) {
		$s = array_merge( $this->defaults(), array_filter( (array) $settings, static fn( $v ) => null !== $v ) );
		ob_start();
		$this->render( $s );
		return ob_get_clean();
	}

	/**
	 * آیا مقدار سوییچ روشن است؟
	 */
	protected static function on( $value ) {
		return 'yes' === $value || true === $value || '1' === $value;
	}
}
