<?php
/**
 * ویجت: آخرین نوشته‌های وبلاگ.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Latest_Posts extends Sharjban_Block {
	public $name  = 'sb-latest-posts';
	public $title = 'آخرین نوشته‌های وبلاگ (شارژبان)';
	public $icon  = 'eicon-posts-grid';

	public function fields() {
		$cats = array( '' => 'همه دسته‌ها' );
		foreach ( get_categories( array( 'hide_empty' => false ) ) as $c ) {
			$cats[ (string) $c->term_id ] = $c->name;
		}
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow'  => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'وبلاگ شارژبان' ),
					'title'    => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'تجربه‌ها و نکته‌های مدیریت ساختمان' ),
					'btn_text' => array( 'type' => 'text', 'label' => 'دکمه', 'default' => 'مشاهده همه نوشته‌ها' ),
					'btn_url'  => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '{{link:blog}}' ),
					'count'    => array( 'type' => 'select', 'label' => 'تعداد', 'default' => '3', 'options' => array( '3' => '۳', '6' => '۶', '9' => '۹' ) ),
					'category' => array( 'type' => 'select', 'label' => 'دسته', 'default' => '', 'options' => $cats ),
				),
			),
		);
	}

	public function render( $s ) {
		$args = array(
			'posts_per_page'      => (int) $s['count'],
			'ignore_sticky_posts' => true,
			'no_found_rows'       => true,
		);
		if ( $s['category'] ) {
			$args['cat'] = (int) $s['category'];
		}
		$query = new WP_Query( $args );
		?>
		<section class="py-10 sm:py-16">
			<div class="container">
				<div class="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
					<?php echo sharjban_heading( $s['eyebrow'], $s['title'] ) . sharjban_button( $s['btn_text'], $s['btn_url'], 'outline' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				</div>
				<div class="mt-12 grid gap-5 md:grid-cols-3">
					<?php
					if ( $query->have_posts() ) {
						while ( $query->have_posts() ) {
							$query->the_post();
							get_template_part( 'template-parts/post-card' );
						}
						wp_reset_postdata();
					} else {
						echo '<p class="rounded-3xl border border-dashed border-line p-8 text-center text-muted md:col-span-3">' . esc_html__( 'به‌زودی نوشته‌های تازه در وبلاگ منتشر می‌شود.', 'sharjban' ) . '</p>';
					}
					?>
				</div>
			</div>
		</section>
		<?php
	}
}
