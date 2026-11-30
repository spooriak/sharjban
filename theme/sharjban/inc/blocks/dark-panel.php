<?php
/**
 * ویجت: پنل سبز تیره با تیتر، تصویر و کاشی‌ها یا فهرست تیک‌دار.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Dark_Panel extends Sharjban_Block {
	public $name  = 'sb-dark-panel';
	public $title = 'پنل تیره ویژگی‌ها (شارژبان)';
	public $icon  = 'eicon-info-box';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow'  => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'یک پنل، همه ابزارها' ),
					'title'    => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'همه ابزارهای مدیریت ساختمان، در یک پنل' ),
					'desc'     => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'از مدیریت شارژ و پرداخت‌ها تا اطلاع‌رسانی و گزارش‌گیری، شارژبان ابزارهای موردنیاز مدیران ساختمان را در یک سیستم ساده و یکپارچه فراهم می‌کند.' ),
					'btn_text' => array( 'type' => 'text', 'label' => 'دکمه', 'default' => 'مشاهده همه امکانات' ),
					'btn_url'  => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '{{link:features}}' ),
					'image'    => array( 'type' => 'media', 'label' => 'تصویر زیر متن', 'default' => 'office.webp' ),
					'style'    => array( 'type' => 'select', 'label' => 'نمایش آیتم‌ها', 'default' => 'tiles', 'options' => array( 'tiles' => 'کاشی‌های دوستونه', 'list' => 'فهرست تیک‌دار' ) ),
					'items'    => array(
						'type'    => 'repeater',
						'label'   => 'آیتم‌ها',
						'default' => array(
							array( 'icon' => 'Award', 'title' => 'تجربه تخصصی در مدیریت ساختمان', 'text' => 'از سال ۱۳۹۱، با تمرکز بر نیازهای واقعی مدیران ساختمان توسعه پیدا کرده‌ایم.' ),
							array( 'icon' => 'Layers', 'title' => 'همه‌چیز در یک سامانه', 'text' => 'محاسبه شارژ، پرداخت آنلاین، مدیریت بدهی‌ها و گزارش‌های مالی؛ یکجا و یکپارچه.' ),
							array( 'icon' => 'Headphones', 'title' => 'پشتیبانی که همراه شماست', 'text' => 'از راه‌اندازی تا استفاده روزمره، برای پاسخ به پرسش‌هایتان کنار شما هستیم.' ),
							array( 'icon' => 'PiggyBank', 'title' => 'متناسب با نیاز و بودجه شما', 'text' => 'از پلن رایگان تا امکانات پیشرفته؛ متناسب با نیاز ساختمان خود انتخاب کنید.' ),
							array( 'icon' => 'MousePointerClick', 'title' => 'سادگی رابط کاربری', 'text' => 'یادگیری آسان و سریع برای مدیر و همه ساکنین ساختمان.' ),
							array( 'icon' => 'Wallet', 'title' => 'مدیریت هوشمند دریافتی‌ها', 'text' => 'رسید پرداخت‌های آنلاین به‌صورت خودکار و با کد پیگیری ثبت می‌شود.' ),
						),
						'fields'  => array(
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'CheckCircle2' ),
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'text'  => array( 'type' => 'textarea', 'label' => 'متن', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		?>
		<section class="container py-10 sm:py-16">
			<div class="relative overflow-hidden rounded-[32px] bg-brand-800 px-6 py-14 sm:rounded-[44px] sm:px-12 sm:py-20">
				<div class="pointer-events-none absolute -top-32 end-[-10%] h-96 w-96 rounded-full bg-lime/15 blur-3xl"></div>
				<div class="relative grid gap-12 lg:grid-cols-12">
					<div class="lg:col-span-5">
						<?php echo sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'], 'start', true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<?php echo sharjban_button( $s['btn_text'], $s['btn_url'], 'lime', true, 'mt-8' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<?php echo sharjban_img( $s['image'], 'mt-10 hidden h-48 w-full rounded-3xl lg:block' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					</div>
					<?php if ( 'list' === $s['style'] ) : ?>
						<ul class="space-y-3 lg:col-span-7">
							<?php foreach ( (array) $s['items'] as $it ) : ?>
								<li class="flex items-start gap-4 rounded-3xl border border-white/10 bg-white/[0.06] p-5" data-reveal>
									<?php echo sharjban_icon( 'CheckCircle2', 'mt-1 h-5 w-5 shrink-0 text-lime' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
									<span class="leading-8 text-white/85"><?php echo $it['title'] ? '<strong class="text-white">' . esc_html( $it['title'] ) . '</strong> ' : ''; ?><?php echo esc_html( $it['text'] ); ?></span>
								</li>
							<?php endforeach; ?>
						</ul>
					<?php else : ?>
						<div class="grid gap-4 sm:grid-cols-2 lg:col-span-7">
							<?php foreach ( (array) $s['items'] as $it ) : ?>
								<div class="flex flex-col rounded-3xl border border-white/10 bg-white/[0.06] p-6 transition hover:bg-white/[0.1]" data-reveal>
									<div class="flex items-center justify-between"><?php echo sharjban_icon_tile( $it['icon'], 'lime', 'h-11 w-11 rounded-xl' ) . sharjban_icon( 'CheckCircle2', 'h-5 w-5 text-lime/60' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
									<h3 class="mt-8 text-[18px] text-white"><?php echo esc_html( $it['title'] ); ?></h3>
									<p class="mt-2 text-[14px] leading-7 text-white/60"><?php echo esc_html( $it['text'] ); ?></p>
								</div>
							<?php endforeach; ?>
						</div>
					<?php endif; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
