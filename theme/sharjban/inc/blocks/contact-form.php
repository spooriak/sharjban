<?php
/**
 * ویجت: فرم کامل مشاوره (تماس با ما).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Contact_Form extends Sharjban_Block {
	public $name  = 'sb-contact-form';
	public $title = 'فرم کامل مشاوره (شارژبان)';
	public $icon  = 'eicon-form-horizontal';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'title'      => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'فرم مشاوره شارژبان' ),
					'desc'       => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'اطلاعات زیر را تکمیل کنید تا کارشناسان ما مناسب‌ترین مسیر را برای ساختمان شما پیشنهاد کنند.' ),
					'challenges' => array( 'type' => 'textarea', 'label' => 'گزینه‌های چالش (هر خط یکی)', 'default' => "پیگیری بدهی واحدها\nمحاسبه شارژ\nگزارش مالی شفاف\nاطلاع‌رسانی به ساکنین\nپرداخت آنلاین\nمدیریت مشاعات\nهماهنگی با هیئت‌مدیره" ),
					'times'      => array( 'type' => 'textarea', 'label' => 'گزینه‌های زمان تماس', 'default' => "صبح\nظهر\nعصر\nهر زمان" ),
					'sources'    => array( 'type' => 'textarea', 'label' => 'گزینه‌های نحوه آشنایی', 'default' => "جستجو در گوگل\nاینستاگرام\nمعرفی دوستان و آشنایان\nتبلیغات و پیامک\nسایر موارد" ),
					'submit'     => array( 'type' => 'text', 'label' => 'متن دکمه ارسال', 'default' => 'ارسال درخواست' ),
					'image'      => array( 'type' => 'media', 'label' => 'تصویر کنار فرم', 'default' => 'office.webp' ),
					'card_title' => array( 'type' => 'text', 'label' => 'کارت روی تصویر', 'default' => 'پاسخ‌گویی سریع' ),
					'anchor'     => array( 'type' => 'text', 'label' => 'شناسه بخش', 'default' => 'consult' ),
				),
			),
		);
	}

	public function render( $s ) {
		$props = array(
			'challenges' => sharjban_lines( $s['challenges'] ),
			'times'      => sharjban_lines( $s['times'] ),
			'sources'    => sharjban_lines( $s['sources'] ),
			'submitText' => $s['submit'],
		);
		?>
		<section<?php echo $s['anchor'] ? ' id="' . esc_attr( $s['anchor'] ) . '"' : ''; ?> class="container py-6">
			<div class="grid gap-8 rounded-[32px] border border-line bg-white p-5 sm:p-10 lg:grid-cols-12">
				<div class="lg:col-span-7">
					<h2 class="text-2xl sm:text-3xl"><?php echo esc_html( $s['title'] ); ?></h2>
					<p class="mb-8 mt-2 text-muted"><?php echo esc_html( $s['desc'] ); ?></p>
					<?php echo sharjban_island( 'contact-form', $props, '<div class="h-96 animate-pulse rounded-3xl bg-cream"></div>' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				</div>
				<div class="relative hidden lg:col-span-5 lg:block">
					<?php echo sharjban_img( $s['image'], 'h-full w-full rounded-3xl', $s['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php if ( $s['card_title'] ) : ?>
						<div class="absolute inset-x-5 bottom-5 flex items-center gap-3 rounded-3xl bg-white/95 p-4 backdrop-blur"><?php echo sharjban_icon_tile( 'Clock', 'lime', 'h-11 w-11 rounded-xl' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><div><div class="font-bold text-brand-800"><?php echo esc_html( $s['card_title'] ); ?></div><div class="text-[13px] text-muted"><?php echo esc_html( sharjban_opt( 'hours' ) ); ?></div></div></div>
					<?php endif; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
