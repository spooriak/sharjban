<?php
/**
 * ویجت: بنر دعوت به اقدام (لایم یا تیره).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Cta extends Sharjban_Block {
	public $name  = 'sb-cta';
	public $title = 'بنر دعوت به اقدام (شارژبان)';
	public $icon  = 'eicon-call-to-action';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'variant'    => array( 'type' => 'select', 'label' => 'رنگ', 'default' => 'lime', 'options' => array( 'lime' => 'لایم', 'dark' => 'سبز تیره' ) ),
					'badge'      => array( 'type' => 'text', 'label' => 'برچسب بالا (خالی = آیکون)', 'default' => '' ),
					'title'      => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'مدیریت ساختمان را با شارژبان شروع کنید' ),
					'desc'       => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'ساختمان خود را در شارژبان ثبت کنید و امکانات موردنیاز برای مدیریت بهتر ساختمان را در یک محیط یکپارچه در اختیار داشته باشید.' ),
					'btn1_text'  => array( 'type' => 'text', 'label' => 'دکمه اصلی', 'default' => 'شروع رایگان' ),
					'btn1_url'   => array( 'type' => 'url', 'label' => 'لینک دکمه اصلی', 'default' => '{{opt:signup_url}}' ),
					'btn2_text'  => array( 'type' => 'text', 'label' => 'دکمه دوم', 'default' => 'محاسبه آنلاین شارژ' ),
					'btn2_url'   => array( 'type' => 'url', 'label' => 'لینک دکمه دوم', 'default' => '{{link:calculator}}' ),
				),
			),
		);
	}

	public function render( $s ) {
		$dark = 'dark' === $s['variant'];
		?>
		<section class="container py-10 sm:py-14">
			<div class="relative overflow-hidden rounded-[32px] px-6 py-14 text-center sm:rounded-[44px] sm:px-10 sm:py-20 <?php echo $dark ? 'bg-brand-800 text-white' : 'bg-lime text-brand-900'; ?>" data-reveal>
				<div class="pointer-events-none absolute -start-24 -top-24 h-72 w-72 rounded-full border <?php echo $dark ? 'border-white/10' : 'border-brand-800/15'; ?>"></div>
				<div class="pointer-events-none absolute -bottom-32 -end-20 h-80 w-80 rounded-full border <?php echo $dark ? 'border-white/10' : 'border-brand-800/15'; ?>"></div>
				<?php if ( $dark ) : ?>
					<div class="pointer-events-none absolute -top-20 start-1/2 h-64 w-64 -translate-x-1/2 rounded-full bg-lime/15 blur-3xl"></div>
				<?php endif; ?>
				<div class="relative mx-auto max-w-3xl">
					<?php if ( $s['badge'] ) : ?>
						<?php echo sharjban_badge( $s['badge'], 'Sparkles', $dark, $dark ? '' : '!bg-brand-800/10' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php else : ?>
						<span class="mx-auto grid h-14 w-14 place-items-center rounded-2xl <?php echo $dark ? 'bg-lime text-brand-900' : 'bg-brand-800 text-lime'; ?>"><?php echo sharjban_icon( 'Sparkles', 'h-6 w-6' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
					<?php endif; ?>
					<h2 class="mt-6 text-[28px] leading-[1.45] sm:text-[44px] <?php echo $dark ? 'text-white' : 'text-brand-900'; ?>"><?php echo esc_html( $s['title'] ); ?></h2>
					<?php if ( $s['desc'] ) : ?>
						<p class="mx-auto mt-4 max-w-xl text-[16px] leading-8 sm:text-[17px] <?php echo $dark ? 'text-white/70' : 'text-brand-900/70'; ?>"><?php echo esc_html( $s['desc'] ); ?></p>
					<?php endif; ?>
					<div class="mt-8 flex flex-wrap justify-center gap-3">
						<?php echo sharjban_button( $s['btn1_text'], $s['btn1_url'], $dark ? 'lime' : 'dark' ) . sharjban_button( $s['btn2_text'], $s['btn2_url'], $dark ? 'light' : 'outline', false ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					</div>
				</div>
			</div>
		</section>
		<?php
	}
}
