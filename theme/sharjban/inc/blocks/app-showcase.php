<?php
/**
 * ویجت: نمایش اپلیکیشن با ماکاپ گوشی و مزایا.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_App_Showcase extends Sharjban_Block {
	public $name  = 'sb-app-showcase';
	public $title = 'نمایش اپلیکیشن (شارژبان)';
	public $icon  = 'eicon-device-mobile';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow' => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'تصاویر محیط نرم‌افزار' ),
					'title'   => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'شارژبان؛ همه امور ساختمان در یک اپلیکیشن' ),
					'desc'    => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'مدیریت مالی، ارتباط با ساکنین، کنترل، نظارت ساختمان و شبکه اجتماعی' ),
					'image'   => array( 'type' => 'media', 'label' => 'تصویر اسکرین‌شات (خالی = ماکاپ گوشی)', 'default' => '' ),
					'items'   => array(
						'type'    => 'repeater',
						'label'   => 'مزایا',
						'default' => array(
							array( 'icon' => 'Clock', 'title' => 'مدیریت بهینه زمان', 'text' => 'صرفه‌جویی در وقت و تسهیل دسترسی به اطلاعات ساختمان در هر لحظه و امن.' ),
							array( 'icon' => 'Eye', 'title' => 'شفاف کردن هزینه‌ها', 'text' => 'مشاهده دقیق هزینه‌های ساختمان برای هر واحد همراه با جزئیات کامل پرداخت‌ها و سهم هر واحد با دسترسی آسان.' ),
							array( 'icon' => 'Headphones', 'title' => 'پشتیبانی آنلاین و پاسخ‌گویی سریع', 'text' => 'ما اینجاییم تا هر گونه سوال، مشکل یا درخواست شما را به‌سرعت بررسی کنیم و بهترین راهکارها را در اختیارتان بگذاریم.' ),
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
		<section class="bg-white py-16 sm:py-24">
			<div class="container">
				<?php echo sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'], 'center' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<div class="mt-14 grid items-center gap-12 lg:grid-cols-2">
					<div class="relative flex justify-center rounded-[40px] bg-brand-800 py-12" data-reveal>
						<div class="pointer-events-none absolute -top-10 end-10 h-48 w-48 rounded-full bg-lime/20 blur-3xl"></div>
						<?php echo ! empty( $s['image']['url'] ) ? sharjban_img( $s['image'], 'relative max-h-[560px] w-auto rounded-3xl object-contain', $s['title'] ) : sharjban_phone_mock( 'manager' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					</div>
					<ul class="space-y-4">
						<?php foreach ( (array) $s['items'] as $b ) : ?>
							<li class="flex gap-4 rounded-[28px] border border-line p-6" data-reveal><?php echo sharjban_icon_tile( $b['icon'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><div><h3 class="text-lg"><?php echo esc_html( $b['title'] ); ?></h3><p class="mt-1 text-[15px] leading-8 text-muted"><?php echo esc_html( $b['text'] ); ?></p></div></li>
						<?php endforeach; ?>
					</ul>
				</div>
			</div>
		</section>
		<?php
	}
}
