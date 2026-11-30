<?php
/**
 * ویجت: همه امکانات در سه گروه.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Feature_Groups extends Sharjban_Block {
	public $name  = 'sb-feature-groups';
	public $title = 'گروه‌های امکانات (شارژبان)';
	public $icon  = 'eicon-bullet-list';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'تیتر و گروه‌ها',
				'fields' => array(
					'eyebrow'     => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'همه امکانات' ),
					'title'       => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'همه امکانات نرم‌افزار مدیریت ساختمان شارژبان' ),
					'desc'        => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'مجموعه‌ای از امکانات کاربردی برای مدیریت ساکنین، امور مالی، شارژ، پرداخت‌ها، ارتباطات و سایر فرایندهای روزمره ساختمان.' ),
					'badge_value' => array( 'type' => 'text', 'label' => 'کادر لایم: عدد', 'default' => '+۷۰' ),
					'badge_label' => array( 'type' => 'text', 'label' => 'کادر لایم: متن', 'default' => 'امکان کاربردی' ),
					'group1'      => array( 'type' => 'text', 'label' => 'عنوان گروه ۱', 'default' => 'مدیریت ساختمان و ساکنین' ),
					'group2'      => array( 'type' => 'text', 'label' => 'عنوان گروه ۲ (تیره)', 'default' => 'مالی، شارژ و پرداخت' ),
					'group3'      => array( 'type' => 'text', 'label' => 'عنوان گروه ۳', 'default' => 'ارتباطات و مشارکت' ),
				),
			),
			'items'   => array(
				'label'  => 'امکانات',
				'fields' => array(
					'items' => array(
						'type'    => 'repeater',
						'label'   => 'امکانات',
						'default' => array(
							array( 'group' => '1', 'icon' => 'Users', 'title' => 'مدیریت اطلاعات ساکنین' ),
							array( 'group' => '2', 'icon' => 'Calculator', 'title' => 'محاسبه خودکار شارژ' ),
							array( 'group' => '3', 'icon' => 'Newspaper', 'title' => 'کانال خبری' ),
						),
						'fields'  => array(
							'group' => array( 'type' => 'select', 'label' => 'گروه', 'default' => '1', 'options' => array( '1' => 'گروه ۱', '2' => 'گروه ۲', '3' => 'گروه ۳' ) ),
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'CheckCircle2' ),
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		?>
		<section class="py-16 sm:py-24">
			<div class="container">
				<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
					<?php echo sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php if ( $s['badge_value'] ) : ?>
						<div class="flex items-center gap-4 rounded-3xl bg-lime px-6 py-5" data-reveal><?php echo sharjban_icon( 'LayoutGrid', 'h-8 w-8 text-brand-900' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><div><div class="text-3xl font-extrabold text-brand-900"><?php echo esc_html( $s['badge_value'] ); ?></div><div class="text-[13px] text-brand-900/70"><?php echo esc_html( $s['badge_label'] ); ?></div></div></div>
					<?php endif; ?>
				</div>
				<div class="mt-12 grid gap-5 lg:grid-cols-3">
					<?php foreach ( array( '1', '2', '3' ) as $g ) : ?>
						<?php $dark = '2' === $g; ?>
						<div class="rounded-[28px] p-7 <?php echo $dark ? 'bg-brand-800 text-white' : 'border border-line bg-white'; ?>" data-reveal>
							<h3 class="text-xl <?php echo $dark ? 'text-white' : ''; ?>"><?php echo esc_html( $s[ 'group' . $g ] ); ?></h3>
							<ul class="mt-6 space-y-3">
								<?php foreach ( (array) $s['items'] as $it ) : ?>
									<?php
									if ( (string) $it['group'] !== $g ) {
										continue;
									}
									?>
									<li class="flex items-center gap-3 rounded-2xl p-2.5 <?php echo $dark ? 'bg-white/[0.06]' : 'bg-cream'; ?>"><?php echo sharjban_icon_tile( $it['icon'], $dark ? 'lime' : 'dark', 'h-10 w-10 rounded-xl' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><span class="text-[15px] font-semibold"><?php echo esc_html( $it['title'] ); ?></span></li>
								<?php endforeach; ?>
							</ul>
						</div>
					<?php endforeach; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
