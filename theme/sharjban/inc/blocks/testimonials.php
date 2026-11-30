<?php
/**
 * ویجت: نظرات مشتریان (شبکه یا نوار متحرک).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Testimonials extends Sharjban_Block {
	public $name  = 'sb-testimonials';
	public $title = 'نظرات مشتریان (شارژبان)';
	public $icon  = 'eicon-testimonial-carousel';

	public function fields() {
		$items = array(
			array( 'برج نگین کهن', 'مدیر ساختمان', 'پلتفرم به ما اجازه می‌ده تا از طریق اپلیکیشن وضعیت شارژ رو چک کنیم و حتی در صورت نیاز زمان شارژ رو تغییر بدیم. واقعاً کاربردی و راحته!' ),
			array( 'مجتمع مسکونی آسمان', 'هیئت‌مدیره', 'شفافیت مالی عالی. همه چیز مشخص و قابل پیگیری هست. گزارش‌های مالی به‌صورت آنلاین در دسترس همه ساکنین قرار داره.' ),
			array( 'ساختمان پارسیان', 'مدیر ساختمان', 'پشتیبانی سریع و دقیق. هر سوالی داشتیم سریع پاسخ دادن. سیستم پرداخت آنلاین هم خیلی راحته.' ),
		);
		return array(
			'content' => array(
				'label'  => 'محتوا',
				'fields' => array(
					'eyebrow'    => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'نظرات مشتریان' ),
					'title'      => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'درباره شارژبان چه می‌گویند؟' ),
					'desc'       => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'نظرات ساختمان‌های مدیریت‌شده توسط شارژبان، نقاط قوت و تجربه‌شان از کار با سامانه.' ),
					'stat_value' => array( 'type' => 'text', 'label' => 'عدد کنار تیتر', 'default' => '+۶۵ هزار' ),
					'stat_label' => array( 'type' => 'text', 'label' => 'توضیح عدد', 'default' => 'کاربر فعال ماهانه' ),
					'layout'     => array( 'type' => 'select', 'label' => 'نمایش', 'default' => 'grid', 'options' => array( 'grid' => 'شبکه سه‌تایی', 'marquee' => 'نوار متحرک دو ردیفه' ) ),
					'items'      => array(
						'type'    => 'repeater',
						'label'   => 'نظرات',
						'title_field' => 'name',
						'default' => array_map( static fn( $i ) => array( 'name' => $i[0], 'role' => $i[1], 'text' => $i[2] ), $items ),
						'fields'  => array(
							'name' => array( 'type' => 'text', 'label' => 'نام', 'default' => '' ),
							'role' => array( 'type' => 'text', 'label' => 'سمت', 'default' => '' ),
							'text' => array( 'type' => 'textarea', 'label' => 'متن نظر', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	private static function initial( $name ) {
		$parts = preg_split( '/\s+/u', trim( $name ) );
		return mb_substr( end( $parts ), 0, 1 );
	}

	public function render( $s ) {
		$items = (array) $s['items'];
		if ( 'marquee' === $s['layout'] ) {
			echo '<section class="py-16 sm:py-24"><div class="container">' . sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'], 'center' ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			$half = (int) ceil( count( $items ) / 2 );
			foreach ( array( array_slice( $items, 0, $half ), array_slice( $items, $half ) ) as $row => $list ) {
				if ( ! $list ) {
					continue;
				}
				ob_start();
				foreach ( $list as $t ) {
					echo '<figure class="flex w-[320px] shrink-0 flex-col rounded-[28px] border border-line bg-white p-6 sm:w-[360px]"><div class="flex items-center gap-3"><span class="grid h-11 w-11 place-items-center rounded-full bg-brand-800 font-bold text-lime">' . esc_html( self::initial( $t['name'] ) ) . '</span><div class="flex-1"><div class="font-bold text-brand-800">' . esc_html( $t['name'] ) . '</div>' . sharjban_stars( 'text-brand-800 [&_svg]:h-3.5 [&_svg]:w-3.5' ) . '</div>' . sharjban_icon( 'Quote', 'h-6 w-6 text-brand-200' ) . '</div><blockquote class="mt-4 text-[15px] leading-8 text-muted">' . esc_html( $t['text'] ) . '</blockquote></figure>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				$cards = ob_get_clean();
				echo '<div class="marquee-mask overflow-hidden ' . ( $row ? 'mt-4' : 'mt-12' ) . '"><div class="flex w-max animate-marquee gap-4 hover:[animation-play-state:paused]' . ( $row ? ' [animation-direction:reverse]' : '' ) . '"><div class="flex gap-4">' . $cards . '</div><div class="flex gap-4" aria-hidden="true">' . $cards . '</div></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
			echo '</section>';
			return;
		}
		?>
		<section class="bg-white py-16 sm:py-24">
			<div class="container">
				<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
					<?php echo sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php if ( $s['stat_value'] ) : ?>
						<div class="flex items-center gap-4" data-reveal><span class="text-5xl font-extrabold text-brand-800"><?php echo esc_html( $s['stat_value'] ); ?></span><span class="text-[14px] leading-6 text-muted"><?php echo sharjban_stars() . esc_html( $s['stat_label'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span></div>
					<?php endif; ?>
				</div>
				<div class="mt-12 grid gap-5 md:grid-cols-3">
					<?php foreach ( $items as $i => $t ) : ?>
						<figure class="flex flex-col rounded-[28px] p-7 <?php echo 1 === $i % 3 ? 'bg-brand-100' : 'bg-cream'; ?>" data-reveal>
							<div class="flex items-center justify-between"><?php echo sharjban_icon_tile( 'Quote', 'dark', 'h-11 w-11 rounded-xl' ) . sharjban_stars(); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
							<blockquote class="mt-6 flex-1 text-[17px] leading-9 text-brand-800">«<?php echo esc_html( $t['text'] ); ?>»</blockquote>
							<figcaption class="mt-6 flex items-center gap-3 border-t border-line pt-5">
								<span class="grid h-11 w-11 place-items-center rounded-full bg-brand-800 text-[15px] font-bold text-lime"><?php echo esc_html( self::initial( $t['name'] ) ); ?></span>
								<span><span class="block font-bold text-brand-800"><?php echo esc_html( $t['name'] ); ?></span><span class="block text-[13px] text-muted"><?php echo esc_html( $t['role'] ); ?></span></span>
							</figcaption>
						</figure>
					<?php endforeach; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
