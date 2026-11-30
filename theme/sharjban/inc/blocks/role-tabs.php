<?php
/**
 * ویجت: تب‌های امکانات مدیر / ساکنین.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Role_Tabs extends Sharjban_Block {
	public $name  = 'sb-role-tabs';
	public $title = 'تب امکانات مدیر و ساکنین (شارژبان)';
	public $icon  = 'eicon-tabs';

	public function fields() {
		$item_fields = array(
			'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'CheckCircle2' ),
			'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
			'text'  => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => '' ),
		);
		return array(
			'tab1' => array(
				'label'  => 'تب اول',
				'fields' => array(
					'tab1_label'      => array( 'type' => 'text', 'label' => 'عنوان تب', 'default' => 'مدیر ساختمان' ),
					'tab1_image'      => array( 'type' => 'media', 'label' => 'تصویر', 'default' => 'office.webp' ),
					'tab1_card_kick'  => array( 'type' => 'text', 'label' => 'کارت تصویر: برچسب', 'default' => 'برای مدیر ساختمان' ),
					'tab1_card_title' => array( 'type' => 'text', 'label' => 'کارت تصویر: عنوان', 'default' => 'مدیریت مالی بدون دفتر و اکسل' ),
					'tab1_items'      => array(
						'type'    => 'repeater',
						'label'   => 'امکانات',
						'default' => array(
							array( 'icon' => 'CalendarClock', 'title' => 'ثبت شارژ اتوماتیک برای واحدها', 'text' => 'در شارژبان، مدیر ساختمان می‌تواند روز و تاریخ دلخواهی را برای ثبت خودکار شارژ تنظیم کند تا مبالغ شارژ هر ماه یا هر فصل به‌صورت سیستمی و خودکار برای واحدها ثبت شود.' ),
						),
						'fields'  => $item_fields,
					),
				),
			),
			'tab2' => array(
				'label'  => 'تب دوم',
				'fields' => array(
					'tab2_label'      => array( 'type' => 'text', 'label' => 'عنوان تب', 'default' => 'ساکنین ساختمان' ),
					'tab2_image'      => array( 'type' => 'media', 'label' => 'تصویر', 'default' => 'living-bright.webp' ),
					'tab2_card_kick'  => array( 'type' => 'text', 'label' => 'کارت تصویر: برچسب', 'default' => 'برای ساکنین ساختمان' ),
					'tab2_card_title' => array( 'type' => 'text', 'label' => 'کارت تصویر: عنوان', 'default' => 'پرداخت شارژ با یک کلیک' ),
					'tab2_items'      => array(
						'type'    => 'repeater',
						'label'   => 'امکانات',
						'default' => array(
							array( 'icon' => 'CreditCard', 'title' => 'پرداخت آسان و آنلاین شارژ ساختمان', 'text' => 'تمامی صورت‌حساب‌های خود را به‌صورت آنلاین مشاهده کنید و با یک کلیک شارژ خود را پرداخت کنید.' ),
						),
						'fields'  => $item_fields,
					),
				),
			),
			'card' => array(
				'label'  => 'دکمه کارت تصویر',
				'fields' => array(
					'card_btn' => array( 'type' => 'text', 'label' => 'متن', 'default' => 'شروع رایگان' ),
					'card_url' => array( 'type' => 'url', 'label' => 'لینک', 'default' => '{{opt:signup_url}}' ),
				),
			),
		);
	}

	public function render( $s ) {
		?>
		<section class="container pb-16 sm:pb-24" data-sb-tabs>
			<div class="grid gap-10 lg:grid-cols-12">
				<div class="lg:col-span-7">
					<div class="inline-flex rounded-full bg-white p-1.5 ring-1 ring-line" role="tablist">
						<?php foreach ( array( 1 => 'User', 2 => 'Users' ) as $n => $icon ) : ?>
							<button type="button" role="tab" data-tab="<?php echo (int) $n; ?>" aria-selected="<?php echo 1 === $n ? 'true' : 'false'; ?>" class="flex items-center gap-2 rounded-full px-5 py-2.5 text-[15px] font-semibold transition <?php echo 1 === $n ? 'bg-brand-800 text-white' : 'text-brand-800'; ?>"><?php echo sharjban_icon( $icon ) . esc_html( $s[ 'tab' . $n . '_label' ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></button>
						<?php endforeach; ?>
					</div>
					<?php foreach ( array( 1, 2 ) as $n ) : ?>
						<div data-panel="<?php echo (int) $n; ?>" <?php echo 1 === $n ? '' : 'hidden'; ?>>
							<div class="mt-6 space-y-3" data-sb-accordion>
								<?php foreach ( (array) $s[ 'tab' . $n . '_items' ] as $i => $f ) : ?>
									<details class="group rounded-3xl border border-line bg-white transition open:border-brand-800/20 open:shadow-soft"<?php echo 0 === $i ? ' open' : ''; ?>>
										<summary class="flex cursor-pointer list-none items-center gap-4 p-4 sm:p-5 [&::-webkit-details-marker]:hidden">
											<span class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-100 text-brand-800 transition group-open:bg-lime group-open:text-brand-900"><?php echo sharjban_icon( $f['icon'], 'h-[22px] w-[22px]' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
											<span class="flex-1 text-[16px] font-bold text-brand-800 sm:text-[17px]"><?php echo esc_html( $f['title'] ); ?></span>
											<?php echo sharjban_icon( 'ChevronDown', 'h-5 w-5 text-brand-800/50 transition group-open:rotate-180' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
										</summary>
										<p class="px-5 pb-5 text-[15px] leading-8 text-muted sm:ps-[84px]"><?php echo esc_html( $f['text'] ); ?></p>
									</details>
								<?php endforeach; ?>
							</div>
						</div>
					<?php endforeach; ?>
				</div>
				<div class="relative lg:col-span-5" data-reveal>
					<?php foreach ( array( 1, 2 ) as $n ) : ?>
						<div data-panel="<?php echo (int) $n; ?>" class="relative h-full" <?php echo 1 === $n ? '' : 'hidden'; ?>>
							<?php echo sharjban_img( $s[ 'tab' . $n . '_image' ], 'h-[420px] w-full rounded-[32px] lg:h-full lg:min-h-[520px]', $s[ 'tab' . $n . '_label' ] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<div class="absolute inset-x-5 bottom-5 rounded-3xl bg-white/95 p-5 shadow-float backdrop-blur">
								<div class="text-[13px] font-semibold text-brand-500"><?php echo esc_html( $s[ 'tab' . $n . '_card_kick' ] ); ?></div>
								<div class="mt-1 text-lg font-extrabold text-brand-800"><?php echo esc_html( $s[ 'tab' . $n . '_card_title' ] ); ?></div>
								<?php if ( $s['card_btn'] ) : ?>
									<a<?php echo sharjban_link_attrs( $s['card_url'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> class="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold text-brand-800 underline decoration-lime decoration-2 underline-offset-4"><?php echo esc_html( $s['card_btn'] ) . sharjban_icon( 'ArrowLeft' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
								<?php endif; ?>
							</div>
						</div>
					<?php endforeach; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
