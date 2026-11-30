<?php
/**
 * ویجت: تصویر + متن + آمار (چرا شارژبان / درباره ما).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_About extends Sharjban_Block {
	public $name  = 'sb-about';
	public $title = 'معرفی با آمار (شارژبان)';
	public $icon  = 'eicon-image-box';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'متن',
				'fields' => array(
					'eyebrow' => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'چرا شارژبان؟' ),
					'title'   => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'چرا مدیران ساختمان شارژبان را انتخاب می‌کنند؟' ),
					'text'    => array( 'type' => 'wysiwyg', 'label' => 'متن', 'default' => 'تجربه تخصصی، امکانات کامل و پشتیبانی مستمر؛ هر آنچه برای مدیریت ساده‌تر ساختمان نیاز دارید. شفافیت و دقت در ثبت امور مالی مهم‌ترین گام در جهت اعتمادسازی است.' ),
					'stats'   => array(
						'type'    => 'repeater',
						'label'   => 'آمار',
						'title_field' => 'value',
						'default' => array(
							array( 'value' => '+۶۵ هزار', 'label' => 'کاربر فعال ماهانه' ),
							array( 'value' => '+۷۰', 'label' => 'امکان کاربردی' ),
							array( 'value' => '۴ پلتفرم', 'label' => 'اندروید، iOS، ویندوز و وب' ),
							array( 'value' => '۹ تا ۲۴', 'label' => 'پشتیبانی هر روز' ),
						),
						'fields'  => array(
							'value' => array( 'type' => 'text', 'label' => 'عدد', 'default' => '' ),
							'label' => array( 'type' => 'text', 'label' => 'توضیح', 'default' => '' ),
						),
					),
				),
			),
			'media'   => array(
				'label'  => 'تصویر',
				'fields' => array(
					'image'       => array( 'type' => 'media', 'label' => 'تصویر', 'default' => 'about-kitchen.webp' ),
					'image_side'  => array( 'type' => 'select', 'label' => 'جای تصویر', 'default' => 'start', 'options' => array( 'start' => 'راست', 'end' => 'چپ' ) ),
					'badge_style' => array( 'type' => 'select', 'label' => 'سبک کارت روی تصویر', 'default' => 'lime', 'options' => array( 'lime' => 'لایم با آیکون', 'dark' => 'تیره با عدد', 'none' => 'بدون کارت' ) ),
					'badge_title' => array( 'type' => 'text', 'label' => 'کارت: عنوان/عدد', 'default' => 'از سال ۱۳۹۱' ),
					'badge_text'  => array( 'type' => 'text', 'label' => 'کارت: توضیح', 'default' => 'تجربه تخصصی مدیریت ساختمان' ),
					'frame'       => array( 'type' => 'switch', 'label' => 'قاب تزئینی روی تصویر', 'default' => true ),
				),
			),
		);
	}

	public function render( $s ) {
		$end = 'end' === $s['image_side'];
		?>
		<section class="py-16 sm:py-24">
			<div class="container grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
				<div class="relative <?php echo $end ? 'lg:order-2' : ''; ?>" data-reveal>
					<?php echo sharjban_img( $s['image'], 'h-[420px] w-full rounded-[32px] sm:h-[560px]', $s['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php if ( self::on( $s['frame'] ) ) : ?>
						<div class="absolute start-5 top-5 h-28 w-24 rounded-3xl border-4 border-white/80 sm:h-40 sm:w-32"></div>
					<?php endif; ?>
					<?php if ( 'lime' === $s['badge_style'] && $s['badge_title'] ) : ?>
						<div class="absolute bottom-5 end-5 flex items-center gap-3 rounded-3xl bg-lime px-5 py-4 shadow-float">
							<?php echo sharjban_icon( 'Award', 'h-7 w-7 text-brand-900' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<div><div class="text-lg font-extrabold text-brand-900"><?php echo esc_html( $s['badge_title'] ); ?></div><div class="text-[12px] text-brand-900/70"><?php echo esc_html( $s['badge_text'] ); ?></div></div>
						</div>
					<?php elseif ( 'dark' === $s['badge_style'] && $s['badge_title'] ) : ?>
						<div class="absolute -bottom-6 start-6 rounded-3xl bg-brand-800 px-6 py-5 text-white shadow-float">
							<div class="text-4xl font-extrabold text-lime"><?php echo esc_html( $s['badge_title'] ); ?></div>
							<div class="text-[13px] text-white/70"><?php echo esc_html( $s['badge_text'] ); ?></div>
						</div>
					<?php endif; ?>
				</div>
				<div>
					<div class="max-w-2xl" data-reveal>
						<?php echo sharjban_eyebrow( $s['eyebrow'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<h2 class="text-[28px] leading-[1.6] sm:text-4xl sm:leading-[1.55] lg:text-[44px]"><?php echo esc_html( $s['title'] ); ?></h2>
						<div class="mt-4 text-[16px] sm:text-[17px]"><?php echo sharjban_rich( $s['text'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
					</div>
					<?php if ( ! empty( $s['stats'] ) ) : ?>
						<dl class="mt-8 grid grid-cols-2 gap-x-6">
							<?php foreach ( $s['stats'] as $st ) : ?>
								<div class="border-t border-line py-6" data-reveal>
									<dt class="text-3xl font-extrabold text-brand-800 sm:text-[42px]"><?php echo esc_html( $st['value'] ); ?></dt>
									<dd class="mt-2 text-[14px] text-muted"><?php echo esc_html( $st['label'] ); ?></dd>
								</div>
							<?php endforeach; ?>
						</dl>
					<?php endif; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
