<?php
/**
 * اتصال ویجت‌های شارژبان به المنتور (فقط وقتی المنتور فعال است بارگذاری می‌شود).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

use Elementor\Controls_Manager;
use Elementor\Repeater;
use Elementor\Widget_Base;

/**
 * کلاس پایه ویجت المنتور که کنترل‌ها را از طرح فیلدهای ویجت شارژبان می‌سازد.
 */
abstract class Sharjban_Elementor_Widget extends Widget_Base {

	/** شناسه ویجت شارژبان */
	const BLOCK = '';

	protected function block() {
		return sharjban_block( static::BLOCK );
	}

	public function get_name() {
		return static::BLOCK;
	}

	public function get_title() {
		return $this->block()->title;
	}

	public function get_icon() {
		return $this->block()->icon;
	}

	public function get_categories() {
		return array( 'sharjban' );
	}

	public function get_keywords() {
		return array( 'sharjban', 'شارژبان' );
	}

	/**
	 * تبدیل یک فیلد به آرگومان‌های کنترل المنتور.
	 */
	protected static function control_args( $def ) {
		$types = array(
			'text'     => Controls_Manager::TEXT,
			'textarea' => Controls_Manager::TEXTAREA,
			'wysiwyg'  => Controls_Manager::WYSIWYG,
			'url'      => Controls_Manager::URL,
			'media'    => Controls_Manager::MEDIA,
			'select'   => Controls_Manager::SELECT,
			'icon'     => Controls_Manager::SELECT,
			'switch'   => Controls_Manager::SWITCHER,
			'number'   => Controls_Manager::NUMBER,
		);
		$args = array(
			'label'   => $def['label'],
			'type'    => $types[ $def['type'] ],
			'default' => Sharjban_Block::normalize_default( $def ),
		);
		if ( in_array( $def['type'], array( 'text', 'url', 'select', 'icon' ), true ) ) {
			$args['label_block'] = true;
		}
		if ( 'textarea' === $def['type'] ) {
			$args['rows'] = isset( $def['rows'] ) ? $def['rows'] : 4;
		}
		if ( 'select' === $def['type'] ) {
			$args['options'] = $def['options'];
		}
		if ( 'icon' === $def['type'] ) {
			$args['options'] = sharjban_icon_options();
		}
		if ( 'switch' === $def['type'] ) {
			$args['label_on']     = __( 'بله', 'sharjban' );
			$args['label_off']    = __( 'خیر', 'sharjban' );
			$args['return_value'] = 'yes';
		}
		if ( ! empty( $def['description'] ) ) {
			$args['description'] = $def['description'];
		}
		if ( ! empty( $def['condition'] ) ) {
			$args['condition'] = $def['condition'];
		}
		if ( 'url' === $def['type'] ) {
			$args['dynamic'] = array( 'active' => true );
		}
		return $args;
	}

	protected function register_controls() {
		foreach ( $this->block()->fields() as $section_id => $section ) {
			$this->start_controls_section(
				$section_id,
				array(
					'label' => $section['label'],
					'tab'   => Controls_Manager::TAB_CONTENT,
				)
			);
			foreach ( $section['fields'] as $key => $def ) {
				if ( 'repeater' === $def['type'] ) {
					$repeater = new Repeater();
					foreach ( $def['fields'] as $sub_key => $sub_def ) {
						$repeater->add_control( $sub_key, self::control_args( $sub_def ) );
					}
					$this->add_control(
						$key,
						array(
							'label'       => $def['label'],
							'type'        => Controls_Manager::REPEATER,
							'fields'      => $repeater->get_controls(),
							'default'     => Sharjban_Block::normalize_default( $def ),
							'title_field' => '{{{ ' . ( isset( $def['title_field'] ) ? $def['title_field'] : 'title' ) . ' }}}',
						)
					);
				} else {
					$this->add_control( $key, self::control_args( $def ) );
				}
			}
			$this->end_controls_section();
		}
	}

	protected function render() {
		$this->block()->render( array_merge( $this->block()->defaults(), (array) $this->get_settings_for_display() ) );
	}
}

// گروه «شارژبان» در پنل ویجت‌ها
add_action(
	'elementor/elements/categories_registered',
	static function ( $manager ) {
		$manager->add_category(
			'sharjban',
			array(
				'title' => __( 'شارژبان', 'sharjban' ),
				'icon'  => 'fa fa-building',
			)
		);
	}
);

// ثبت ویجت‌ها
add_action(
	'elementor/widgets/register',
	static function ( $widgets_manager ) {
		require SHARJBAN_DIR . '/inc/elementor-widgets.php';
		foreach ( sharjban_block_classes() as $name => $class ) {
			$widget_class = 'Sharjban_EW_' . $class;
			if ( class_exists( $widget_class ) ) {
				$widgets_manager->register( new $widget_class() );
			}
		}
	}
);

// پیش‌نمایش ویرایشگر: پس‌زمینه و فونت قالب
add_action(
	'elementor/preview/enqueue_styles',
	static function () {
		wp_enqueue_style( 'sharjban' );
	}
);
