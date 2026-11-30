<?php
/**
 * ویجت: فرم کوتاه درخواست مشاوره.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Consult extends Sharjban_Block {
	public $name  = 'sb-consult';
	public $title = 'فرم کوتاه مشاوره (شارژبان)';
	public $icon  = 'eicon-form-horizontal';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow'   => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'مشاوره رایگان' ),
					'title'     => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'برای مشاوره رایگان همین الان اقدام کنید!' ),
					'desc'      => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'اطلاعات کوتاه زیر را ثبت کنید تا کارشناسان ما در اولین فرصت با شما تماس بگیرند.' ),
					'link_pre'  => array( 'type' => 'text', 'label' => 'متن قبل از لینک', 'default' => 'برای توضیحات بیشتر،' ),
					'link_text' => array( 'type' => 'text', 'label' => 'متن لینک', 'default' => 'فرم کامل مشاوره' ),
					'link_url'  => array( 'type' => 'url', 'label' => 'لینک', 'default' => '{{link:contact}}#consult' ),
					'link_post' => array( 'type' => 'text', 'label' => 'متن بعد از لینک', 'default' => 'را تکمیل کنید.' ),
				),
			),
		);
	}

	public function render( $s ) {
		?>
		<section class="container py-10 sm:py-14">
			<div class="rounded-[32px] bg-brand-100 p-6 sm:rounded-[40px] sm:p-12" data-reveal>
				<div class="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
					<div>
						<?php echo sharjban_eyebrow( $s['eyebrow'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<h2 class="text-2xl sm:text-4xl"><?php echo esc_html( $s['title'] ); ?></h2>
						<p class="mt-3 text-muted"><?php echo esc_html( $s['desc'] ); ?></p>
					</div>
					<?php if ( $s['link_text'] ) : ?>
						<p class="text-[14px] text-muted"><?php echo esc_html( $s['link_pre'] ); ?> <a<?php echo sharjban_link_attrs( $s['link_url'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> class="font-bold text-brand-800 underline decoration-lime decoration-2 underline-offset-4"><?php echo esc_html( $s['link_text'] ); ?></a> <?php echo esc_html( $s['link_post'] ); ?></p>
					<?php endif; ?>
				</div>
				<?php echo sharjban_island( 'consult', new stdClass(), '<div class="h-[76px] rounded-2xl bg-white/60"></div>' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
			</div>
		</section>
		<?php
	}
}
