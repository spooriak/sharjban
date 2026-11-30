<?php
/**
 * ویجت: سربرگ صفحات داخلی (مسیر صفحه، تیتر، توضیح، دکمه‌ها و بخش کناری).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Page_Hero extends Sharjban_Block {
	public $name  = 'sb-page-hero';
	public $title = 'سربرگ صفحه داخلی (شارژبان)';
	public $icon  = 'eicon-header';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'متن‌ها',
				'fields' => array(
					'crumb_parent'     => array( 'type' => 'text', 'label' => 'مسیر صفحه: والد (اختیاری)', 'default' => '' ),
					'crumb_parent_url' => array( 'type' => 'url', 'label' => 'لینک والد', 'default' => '' ),
					'crumb_current'    => array( 'type' => 'text', 'label' => 'مسیر صفحه: نام این صفحه', 'default' => 'امکانات و راهکارها' ),
					'badge'            => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'امکانات شارژبان برای همه اعضای ساختمان' ),
					'badge_icon'       => array( 'type' => 'icon', 'label' => 'آیکون برچسب', 'default' => 'Sparkles' ),
					'title'            => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'امکانات نرم‌افزار مدیریت ساختمان شارژبان' ),
					'desc'             => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'تمام ابزارهای موردنیاز برای مدیریت مالی، شارژ، ساکنین، ارتباطات و امور روزمره ساختمان؛ متناسب با نیاز مدیران و ساکنین.' ),
					'btn1_text'        => array( 'type' => 'text', 'label' => 'دکمه اول', 'default' => '' ),
					'btn1_url'         => array( 'type' => 'url', 'label' => 'لینک دکمه اول', 'default' => '' ),
					'btn2_text'        => array( 'type' => 'text', 'label' => 'دکمه دوم', 'default' => '' ),
					'btn2_url'         => array( 'type' => 'url', 'label' => 'لینک دکمه دوم', 'default' => '' ),
					'chips'            => array(
						'type'    => 'repeater',
						'label'   => 'برچسب‌های کوچک کنار دکمه',
						'default' => array(),
						'fields'  => array(
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'Check' ),
							'title' => array( 'type' => 'text', 'label' => 'متن', 'default' => '' ),
						),
					),
					'note'             => array( 'type' => 'text', 'label' => 'یادداشت کوچک زیر دکمه‌ها', 'default' => '' ),
				),
			),
			'aside'   => array(
				'label'  => 'بخش کناری',
				'fields' => array(
					'aside'          => array( 'type' => 'select', 'label' => 'نوع بخش کناری', 'default' => 'none', 'options' => array( 'none' => 'هیچ', 'image' => 'تصویر با کارت', 'list' => 'کارت فهرست تیره', 'phones' => 'ماکاپ گوشی', 'card' => 'کارت متنی تیره' ) ),
					'aside_image'    => array( 'type' => 'media', 'label' => 'تصویر', 'default' => 'lobby.webp', 'condition' => array( 'aside' => 'image' ) ),
					'aside_icon'     => array( 'type' => 'icon', 'label' => 'آیکون کارت', 'default' => 'ShieldCheck' ),
					'aside_title'    => array( 'type' => 'text', 'label' => 'عنوان کارت / فهرست', 'default' => '' ),
					'aside_text'     => array( 'type' => 'textarea', 'label' => 'متن کارت', 'default' => '' ),
					'aside_btn_text' => array( 'type' => 'text', 'label' => 'دکمه کارت', 'default' => '' ),
					'aside_btn_url'  => array( 'type' => 'url', 'label' => 'لینک دکمه کارت', 'default' => '' ),
					'aside_rows'     => array(
						'type'      => 'repeater',
						'label'     => 'ردیف‌های فهرست',
						'default'   => array(),
						'condition' => array( 'aside' => 'list' ),
						'fields'    => array(
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'Sparkles' ),
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'tag'   => array( 'type' => 'text', 'label' => 'برچسب', 'default' => '' ),
						),
					),
					'aside_foot'     => array( 'type' => 'text', 'label' => 'فهرست: عنوان کادر پایین', 'default' => '', 'condition' => array( 'aside' => 'list' ) ),
					'aside_foot_sub' => array( 'type' => 'text', 'label' => 'فهرست: زیرعنوان کادر پایین', 'default' => '', 'condition' => array( 'aside' => 'list' ) ),
				),
			),
		);
	}

	public function render( $s ) {
		$has_aside = 'none' !== $s['aside'];
		?>
		<section class="relative overflow-hidden pb-14 pt-8 sm:pb-20 sm:pt-12">
			<div class="pointer-events-none absolute -top-32 end-[-10%] h-[420px] w-[420px] rounded-full bg-brand-100/70 blur-3xl"></div>
			<div class="container relative">
				<nav aria-label="مسیر صفحه" class="mb-8">
					<ol class="flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
						<li><a href="<?php echo esc_url( home_url( '/' ) ); ?>" class="hover:text-brand-800">خانه</a></li>
						<?php if ( $s['crumb_parent'] ) : ?>
							<li class="flex items-center gap-1.5"><?php echo sharjban_icon( 'ChevronLeft', 'h-3.5 w-3.5 opacity-50' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><a<?php echo sharjban_link_attrs( $s['crumb_parent_url'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?> class="hover:text-brand-800"><?php echo esc_html( $s['crumb_parent'] ); ?></a></li>
						<?php endif; ?>
						<li class="flex items-center gap-1.5"><?php echo sharjban_icon( 'ChevronLeft', 'h-3.5 w-3.5 opacity-50' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><span class="font-semibold text-brand-800"><?php echo esc_html( $s['crumb_current'] ? $s['crumb_current'] : $s['title'] ); ?></span></li>
					</ol>
				</nav>
				<div class="<?php echo $has_aside ? 'grid items-center gap-10 lg:grid-cols-12' : ''; ?>">
					<div class="<?php echo $has_aside ? 'lg:col-span-7' : 'max-w-3xl'; ?>">
						<?php echo sharjban_badge( $s['badge'], $s['badge_icon'], false, 'mb-6' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<h1 class="text-[32px] leading-[1.4] sm:text-5xl sm:leading-[1.35] lg:text-[56px]" data-reveal><?php echo esc_html( $s['title'] ); ?></h1>
						<?php if ( $s['desc'] ) : ?>
							<p class="mt-5 max-w-2xl text-[16px] leading-8 text-muted sm:text-[18px] sm:leading-9" data-reveal><?php echo esc_html( $s['desc'] ); ?></p>
						<?php endif; ?>
						<?php if ( $s['btn1_text'] || $s['btn2_text'] || ! empty( $s['chips'] ) ) : ?>
							<div class="mt-8 flex flex-wrap items-center gap-3">
								<?php echo sharjban_button( $s['btn1_text'], $s['btn1_url'] ) . sharjban_button( $s['btn2_text'], $s['btn2_url'], 'outline', false ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
								<?php foreach ( (array) $s['chips'] as $chip ) : ?>
									<span class="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-semibold text-brand-800 ring-1 ring-line"><?php echo sharjban_icon( $chip['icon'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( $chip['title'] ); ?></span>
								<?php endforeach; ?>
							</div>
						<?php endif; ?>
						<?php if ( $s['note'] ) : ?>
							<p class="mt-4 flex items-center gap-2 text-[13px] text-muted"><?php echo sharjban_icon( 'Info' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( $s['note'] ); ?></p>
						<?php endif; ?>
					</div>
					<?php if ( $has_aside ) : ?>
						<div class="lg:col-span-5" data-reveal><?php $this->aside( $s ); ?></div>
					<?php endif; ?>
				</div>
			</div>
		</section>
		<?php
	}

	private function aside( $s ) {
		switch ( $s['aside'] ) {
			case 'image':
				echo '<div class="relative">' . sharjban_img( $s['aside_image'], 'h-[360px] w-full rounded-[32px] sm:h-[440px]', $s['title'], true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				if ( $s['aside_title'] ) {
					echo '<div class="absolute bottom-4 start-4 flex items-center gap-3 rounded-3xl bg-white p-3 pe-5 shadow-float">' . sharjban_icon_tile( $s['aside_icon'] ) . '<div><div class="font-bold text-brand-800">' . esc_html( $s['aside_title'] ) . '</div><div class="text-[12px] text-muted">' . esc_html( $s['aside_text'] ) . '</div></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</div>';
				break;
			case 'list':
				echo '<div class="rounded-[32px] bg-brand-800 p-6 text-white shadow-float sm:p-8"><div class="text-[13px] font-semibold text-lime">' . esc_html( $s['aside_title'] ) . '</div><ul class="mt-5 space-y-3">';
				foreach ( (array) $s['aside_rows'] as $r ) {
					echo '<li class="flex items-center gap-3 rounded-2xl bg-white/[0.07] p-3"><span class="grid h-10 w-10 place-items-center rounded-xl bg-lime text-brand-900">' . sharjban_icon( $r['icon'], 'h-5 w-5' ) . '</span><span class="flex-1 font-semibold">' . esc_html( $r['title'] ) . '</span>' . ( $r['tag'] ? '<span class="rounded-full bg-white/10 px-3 py-1 text-[12px] text-white/80">' . esc_html( $r['tag'] ) . '</span>' : '' ) . '</li>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</ul>';
				if ( $s['aside_foot'] ) {
					echo '<a' . sharjban_link_attrs( $s['aside_btn_url'] ) . ' class="mt-5 flex items-center justify-between rounded-2xl bg-lime px-5 py-4 text-brand-900"><span><span class="block font-extrabold">' . esc_html( $s['aside_foot'] ) . '</span><span class="block text-[13px] text-brand-900/70">' . esc_html( $s['aside_foot_sub'] ) . '</span></span>' . sharjban_icon( 'ArrowLeft', 'h-5 w-5' ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</div>';
				break;
			case 'phones':
				echo '<div class="relative flex justify-center gap-4 py-4"><div class="absolute inset-x-6 bottom-0 top-16 rounded-[40px] bg-brand-100"></div>' . sharjban_phone_mock( 'manager', 'relative hidden -rotate-3 sm:block' ) . sharjban_phone_mock( 'resident', 'relative rotate-3 sm:-ms-24 sm:mt-10' ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				break;
			case 'card':
				echo '<div class="rounded-[32px] bg-brand-800 p-7 text-white">' . sharjban_icon( $s['aside_icon'], 'h-8 w-8 text-lime' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				if ( $s['aside_title'] ) {
					echo '<h2 class="mt-4 text-xl text-white">' . esc_html( $s['aside_title'] ) . '</h2>';
				}
				echo '<p class="mt-4 leading-8 text-white/80">' . esc_html( $s['aside_text'] ) . '</p>' . sharjban_button( $s['aside_btn_text'], $s['aside_btn_url'], 'lime', true, 'mt-6' ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				break;
		}
	}
}
