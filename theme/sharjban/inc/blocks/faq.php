<?php
/**
 * ویجت: سوالات متداول (آکاردئون) با کارت کناری.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Faq extends Sharjban_Block {
	public $name  = 'sb-faq';
	public $title = 'سوالات متداول (شارژبان)';
	public $icon  = 'eicon-accordion';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'تیتر و کارت کناری',
				'fields' => array(
					'eyebrow'     => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'سوالات متداول' ),
					'title'       => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'هر آنچه باید بدانید' ),
					'aside'       => array( 'type' => 'select', 'label' => 'کارت کناری', 'default' => 'help', 'options' => array( 'none' => 'بدون کارت', 'help' => 'کارت «هنوز سوالی دارید؟»', 'guide' => 'کارت تیره راهنما با لینک‌ها' ) ),
					'card_icon'   => array( 'type' => 'icon', 'label' => 'آیکون کارت', 'default' => 'MessagesSquare' ),
					'card_title'  => array( 'type' => 'text', 'label' => 'عنوان کارت', 'default' => 'هنوز سوالی دارید؟' ),
					'card_text'   => array( 'type' => 'textarea', 'label' => 'متن کارت', 'default' => 'تیم پشتیبانی ما از ۹ صبح تا ۱۲ شب کنار شماست تا مناسب‌ترین مسیر را برای ساختمان‌تان پیدا کنید.' ),
					'card_links'  => array( 'type' => 'textarea', 'label' => 'لینک‌های کارت راهنما (هر خط: عنوان|لینک)', 'default' => '' ),
					'card_btn'    => array( 'type' => 'text', 'label' => 'دکمه کارت', 'default' => 'ارتباط با ما' ),
					'card_url'    => array( 'type' => 'url', 'label' => 'لینک دکمه کارت', 'default' => '{{link:contact}}' ),
					'more_text'   => array( 'type' => 'text', 'label' => 'لینک «همه سوالات»', 'default' => 'مشاهده همه سوالات' ),
					'more_url'    => array( 'type' => 'url', 'label' => 'لینک همه سوالات', 'default' => '{{link:faq}}' ),
					'anchor'      => array( 'type' => 'text', 'label' => 'شناسه بخش', 'default' => '' ),
				),
			),
			'items'   => array(
				'label'  => 'سوال‌ها',
				'fields' => array(
					'items' => array(
						'type'        => 'repeater',
						'label'       => 'سوال‌ها',
						'title_field' => 'q',
						'default'     => array(
							array( 'q' => 'آیا امکان اعمال شارژ علاوه بر مبلغ ثابت با ضریب متراژ و نفرات وجود دارد؟', 'a' => 'بله، در بخش تنظیم شارژ می‌توانید شارژ ثابت و شارژ بر اساس متراژ، نفرات و موارد دیگر را برای واحدها تعریف کنید.' ),
							array( 'q' => 'فرق شارژبان با گروه تلگرام یا واتساپ چیست؟', 'a' => 'شارژبان یک نرم‌افزار مدیریت ساختمان و حساب‌های ساختمان است که امکان ارتباط مدیر با ساکنین، مدیریت مالی، اطلاع‌رسانی و گزارش‌گیری را یکپارچه فراهم می‌کند.' ),
							array( 'q' => 'هزینه اشتراک شارژبان چقدر است؟', 'a' => 'استفاده از شارژبان به‌صورت کلی رایگان است و در صورت نیاز به امکانات بیشتر می‌توانید اشتراک متناسب با ساختمان خود را در صفحه قیمت‌گذاری مشاهده کنید.', 'link_text' => 'مشاهده اطلاعات بیشتر', 'link_url' => '{{link:pricing}}' ),
						),
						'fields'      => array(
							'q'         => array( 'type' => 'text', 'label' => 'سوال', 'default' => '' ),
							'a'         => array( 'type' => 'textarea', 'label' => 'پاسخ', 'default' => '' ),
							'link_text' => array( 'type' => 'text', 'label' => 'متن لینک (اختیاری)', 'default' => '' ),
							'link_url'  => array( 'type' => 'url', 'label' => 'لینک', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		$has_aside = 'none' !== $s['aside'] || $s['title'];
		?>
		<section<?php echo $s['anchor'] ? ' id="' . esc_attr( $s['anchor'] ) . '"' : ''; ?> class="py-16 sm:py-24">
			<div class="container grid gap-10 lg:grid-cols-12">
				<?php if ( $has_aside ) : ?>
					<div class="lg:col-span-4">
						<?php echo sharjban_heading( $s['eyebrow'], $s['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<?php if ( 'help' === $s['aside'] ) : ?>
							<div class="<?php echo $s['title'] ? 'mt-8' : ''; ?> rounded-[28px] bg-brand-100 p-7" data-reveal>
								<?php echo sharjban_icon_tile( $s['card_icon'], 'dark', 'h-11 w-11 rounded-xl' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
								<h3 class="mt-5 text-xl"><?php echo esc_html( $s['card_title'] ); ?></h3>
								<p class="mt-2 text-[15px] leading-7 text-muted"><?php echo esc_html( $s['card_text'] ); ?></p>
								<?php echo sharjban_button( $s['card_btn'], $s['card_url'], 'dark', true, 'mt-6' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							</div>
						<?php elseif ( 'guide' === $s['aside'] ) : ?>
							<div class="<?php echo $s['title'] ? 'mt-8' : ''; ?> rounded-[28px] bg-brand-800 p-7 text-white lg:sticky lg:top-28">
								<?php echo sharjban_icon_tile( $s['card_icon'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
								<h2 class="mt-5 text-xl text-white"><?php echo esc_html( $s['card_title'] ); ?></h2>
								<p class="mt-2 text-[15px] leading-8 text-white/70"><?php echo esc_html( $s['card_text'] ); ?></p>
								<ul class="mt-5 space-y-2 text-[14px]">
									<?php
									foreach ( sharjban_lines( $s['card_links'] ) as $line ) {
										$parts = array_map( 'trim', explode( '|', $line, 2 ) );
										echo '<li><a href="' . esc_url( sharjban_url( isset( $parts[1] ) ? $parts[1] : '#' ) ) . '" class="block rounded-2xl bg-white/[0.07] px-4 py-3 hover:bg-white/[0.12]">' . esc_html( $parts[0] ) . '</a></li>';
									}
									?>
								</ul>
								<?php echo sharjban_button( $s['card_btn'], $s['card_url'], 'lime', true, 'mt-6 w-full' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							</div>
						<?php endif; ?>
					</div>
				<?php endif; ?>
				<div class="<?php echo $has_aside ? 'lg:col-span-8' : 'lg:col-span-12'; ?> <?php echo 'guide' === $s['aside'] ? 'lg:order-first' : ''; ?>">
					<div class="space-y-3" data-sb-accordion>
						<?php foreach ( (array) $s['items'] as $i => $it ) : ?>
							<details class="group rounded-3xl border border-line bg-white transition open:border-brand-800/20 open:shadow-soft"<?php echo 0 === $i ? ' open' : ''; ?>>
								<summary class="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 sm:px-6 [&::-webkit-details-marker]:hidden">
									<span class="text-[16px] font-bold leading-7 text-brand-800 sm:text-[17px]"><?php echo esc_html( $it['q'] ); ?></span>
									<span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-800 transition group-open:rotate-45 group-open:bg-brand-800 group-open:text-lime"><?php echo sharjban_icon( 'Plus', 'h-4 w-4' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
								</summary>
								<div class="px-5 pb-5 text-[15px] leading-8 text-muted sm:px-6">
									<p><?php echo esc_html( $it['a'] ); ?></p>
									<?php if ( ! empty( $it['link_text'] ) ) : ?>
										<a<?php echo sharjban_link_attrs( $it['link_url'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> class="mt-2 inline-block font-semibold text-brand-800 underline decoration-lime decoration-2 underline-offset-4"><?php echo esc_html( $it['link_text'] ); ?></a>
									<?php endif; ?>
								</div>
							</details>
						<?php endforeach; ?>
					</div>
					<?php if ( $s['more_text'] ) : ?>
						<a<?php echo sharjban_link_attrs( $s['more_url'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> class="mt-6 inline-flex items-center gap-2 font-bold text-brand-800"><?php echo esc_html( $s['more_text'] ) . sharjban_icon( 'ArrowLeft' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></a>
					<?php endif; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
