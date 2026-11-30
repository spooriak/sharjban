<?php
/**
 * ویجت: سربرگ صفحه اصلی.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Hero extends Sharjban_Block {
	public $name  = 'sb-hero';
	public $title = 'سربرگ صفحه اصلی (شارژبان)';
	public $icon  = 'eicon-header';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'متن‌ها',
				'fields' => array(
					'badge'           => array( 'type' => 'text', 'label' => 'برچسب بالا', 'default' => 'از سال ۱۳۹۱ همراه ساختمان‌های شما' ),
					'title'           => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'نرم‌افزار مدیریت ساختمان و' ),
					'highlight'       => array( 'type' => 'text', 'label' => 'بخش هایلایت تیتر', 'default' => 'شارژ آپارتمان' ),
					'desc'            => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'شارژبان به مدیران ساختمان کمک می‌کند شارژ و بدهی واحدها را محاسبه کنند، پرداخت آنلاین بگیرند، هزینه‌ها را شفاف گزارش کنند، اطلاع‌رسانی خودکار داشته باشند و ارتباط با ساکنین را منظم‌تر مدیریت کنند.' ),
					'btn1_text'       => array( 'type' => 'text', 'label' => 'دکمه اول', 'default' => 'محاسبه آنلاین شارژ ساختمان' ),
					'btn1_url'        => array( 'type' => 'url', 'label' => 'لینک دکمه اول', 'default' => '{{link:calculator}}' ),
					'btn2_text'       => array( 'type' => 'text', 'label' => 'دکمه دوم', 'default' => 'مشاهده امکانات' ),
					'btn2_url'        => array( 'type' => 'url', 'label' => 'لینک دکمه دوم', 'default' => '{{link:features}}' ),
					'trust'           => array( 'type' => 'text', 'label' => 'متن اعتماد', 'default' => 'بیش از ۶۵ هزار کاربر فعال ماهانه' ),
				),
			),
			'media'   => array(
				'label'  => 'تصویر و کارت‌های شناور',
				'fields' => array(
					'image'        => array( 'type' => 'media', 'label' => 'تصویر بزرگ', 'default' => 'hero-living.webp' ),
					'avatar1'      => array( 'type' => 'media', 'label' => 'آواتار ۱', 'default' => 'avatar-1.webp' ),
					'avatar2'      => array( 'type' => 'media', 'label' => 'آواتار ۲', 'default' => 'avatar-2.webp' ),
					'avatar3'      => array( 'type' => 'media', 'label' => 'آواتار ۳', 'default' => 'avatar-3.webp' ),
					'stat_value'   => array( 'type' => 'text', 'label' => 'عدد کارت آمار', 'default' => '+۶۵ هزار' ),
					'stat_label'   => array( 'type' => 'text', 'label' => 'متن کارت آمار', 'default' => 'کاربر فعال ماهانه' ),
					'notif_title'  => array( 'type' => 'text', 'label' => 'کارت اعلان: عنوان', 'default' => 'پرداخت موفق شارژ' ),
					'notif_sub'    => array( 'type' => 'text', 'label' => 'کارت اعلان: زیرعنوان', 'default' => 'واحد ۱۲ · رسید خودکار ثبت شد' ),
					'notif_amount' => array( 'type' => 'text', 'label' => 'کارت اعلان: مبلغ', 'default' => '۱٬۲۵۰٬۰۰۰ تومان' ),
					'card_icon'    => array( 'type' => 'icon', 'label' => 'کارت پایین: آیکون', 'default' => 'CalendarCheck' ),
					'card_title'   => array( 'type' => 'text', 'label' => 'کارت پایین: عنوان', 'default' => 'ثبت شارژ خودکار' ),
					'card_sub'     => array( 'type' => 'text', 'label' => 'کارت پایین: زیرعنوان', 'default' => 'ماهانه یا فصلی، بدون دردسر' ),
					'chip'         => array( 'type' => 'text', 'label' => 'برچسب شیشه‌ای', 'default' => 'پرداخت آنلاین بدون کارمزد' ),
				),
			),
		);
	}

	public function render( $s ) {
		?>
		<section class="relative overflow-hidden pb-10 pt-10 sm:pt-14">
			<div class="pointer-events-none absolute -top-40 start-[-10%] h-[520px] w-[520px] rounded-full bg-brand-100/80 blur-3xl"></div>
			<div class="container relative">
				<?php echo sharjban_badge( $s['badge'], 'Building2' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<div class="mt-8 grid gap-8 lg:grid-cols-12 lg:items-end">
					<h1 class="text-[34px] leading-[1.45] sm:text-6xl sm:leading-[1.35] lg:col-span-7 lg:text-[68px]" data-reveal><?php echo sharjban_highlight_title( $s['title'], $s['highlight'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></h1>
					<div class="lg:col-span-5" data-reveal>
						<p class="text-[16px] leading-8 text-muted sm:text-[18px] sm:leading-9"><?php echo esc_html( $s['desc'] ); ?></p>
						<div class="mt-7 flex flex-wrap gap-3">
							<?php echo sharjban_button( $s['btn1_text'], $s['btn1_url'] ) . sharjban_button( $s['btn2_text'], $s['btn2_url'], 'outline', false ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						</div>
						<?php if ( $s['trust'] ) : ?>
							<div class="mt-7 flex items-center gap-3">
								<div class="flex -space-x-3 space-x-reverse">
									<?php
									foreach ( array( 'avatar1', 'avatar2', 'avatar3' ) as $a ) {
										echo sharjban_img( $s[ $a ], 'h-11 w-11 rounded-full ring-[3px] ring-cream', '', true, 'thumbnail' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
									}
									?>
								</div>
								<div class="text-[13px] leading-6 text-muted"><?php echo sharjban_stars(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( $s['trust'] ); ?></div>
							</div>
						<?php endif; ?>
					</div>
				</div>

				<div class="relative mt-12" data-reveal>
					<div class="overflow-hidden rounded-[28px] sm:rounded-[40px]">
						<?php echo sharjban_img( $s['image'], 'h-[380px] w-full sm:h-[540px] lg:h-[600px]', $s['title'] . ' ' . $s['highlight'], true, 'full' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<div class="pointer-events-none absolute inset-0 rounded-[28px] bg-gradient-to-t from-brand-900/35 via-transparent to-transparent sm:rounded-[40px]"></div>
					</div>
					<?php if ( $s['stat_value'] ) : ?>
						<div class="absolute end-4 top-4 rounded-3xl bg-brand-800 px-5 py-4 text-white shadow-float sm:end-8 sm:top-8 sm:px-7 sm:py-5">
							<div class="text-3xl font-extrabold text-lime sm:text-5xl"><?php echo esc_html( $s['stat_value'] ); ?></div>
							<div class="mt-1 text-[12px] text-white/75 sm:text-[13px]"><?php echo esc_html( $s['stat_label'] ); ?></div>
						</div>
					<?php endif; ?>
					<?php if ( $s['notif_title'] ) : ?>
						<div class="absolute start-6 top-1/3 hidden w-72 rounded-3xl bg-white/95 p-4 shadow-float backdrop-blur md:block">
							<div class="flex items-center gap-3">
								<span class="grid h-10 w-10 place-items-center rounded-2xl bg-lime"><?php echo sharjban_icon( 'CheckCircle2', 'h-5 w-5 text-brand-900' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
								<div>
									<div class="text-[14px] font-bold text-brand-800"><?php echo esc_html( $s['notif_title'] ); ?></div>
									<div class="text-[12px] text-muted"><?php echo esc_html( $s['notif_sub'] ); ?></div>
								</div>
							</div>
							<?php if ( $s['notif_amount'] ) : ?>
								<div class="mt-3 flex items-center justify-between rounded-2xl bg-cream px-3 py-2 text-[13px]"><span class="text-muted">مبلغ</span><span class="font-bold text-brand-800"><?php echo esc_html( $s['notif_amount'] ); ?></span></div>
							<?php endif; ?>
						</div>
					<?php endif; ?>
					<?php if ( $s['card_title'] ) : ?>
						<div class="absolute bottom-4 end-4 flex items-center gap-3 rounded-3xl bg-white p-3 pe-5 shadow-float sm:bottom-8 sm:end-8">
							<?php echo sharjban_icon_tile( $s['card_icon'], 'lime', 'h-11 w-11' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<div>
								<div class="text-[14px] font-bold text-brand-800"><?php echo esc_html( $s['card_title'] ); ?></div>
								<div class="text-[12px] text-muted"><?php echo esc_html( $s['card_sub'] ); ?></div>
							</div>
						</div>
					<?php endif; ?>
					<?php if ( $s['chip'] ) : ?>
						<div class="absolute bottom-8 start-8 hidden items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-[13px] font-medium text-white ring-1 ring-white/30 backdrop-blur-md sm:flex"><?php echo sharjban_icon( 'Wifi', 'h-4 w-4 text-lime' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( $s['chip'] ); ?></div>
					<?php endif; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
