<?php
/**
 * ویجت: متن + تصویر یا کارت‌های کناری (مقایسه، طرح‌ها، مراحل).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Text_Media extends Sharjban_Block {
	public $name  = 'sb-text-media';
	public $title = 'متن و تصویر/کارت (شارژبان)';
	public $icon  = 'eicon-image-before-after';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'متن',
				'fields' => array(
					'eyebrow'  => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'محاسبه شفاف‌تر' ),
					'title'    => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'چرا محاسبه شارژ ساختمان باید شفاف باشد؟' ),
					'text'     => array( 'type' => 'wysiwyg', 'label' => 'متن', 'default' => "شارژ ساختمان فقط یک عدد ماهانه نیست؛ نتیجه توافقی است که هزینه‌های مشترک را بین واحدها توزیع می‌کند.\n\nمحاسبه آنلاین به‌ویژه زمانی مفید است که هزینه‌ها از یک جنس نیستند." ),
					'btn_text' => array( 'type' => 'text', 'label' => 'دکمه', 'default' => '' ),
					'btn_url'  => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '' ),
					'btn_style' => array( 'type' => 'select', 'label' => 'سبک دکمه', 'default' => 'lime', 'options' => array( 'lime' => 'لایم', 'dark' => 'تیره', 'outline' => 'خطی' ) ),
					'bg'       => array( 'type' => 'select', 'label' => 'پس‌زمینه', 'default' => 'white', 'options' => array( 'none' => 'بدون رنگ', 'white' => 'سفید', 'panel' => 'کادر نعنایی', 'box' => 'کادر سفید' ) ),
					'anchor'   => array( 'type' => 'text', 'label' => 'شناسه بخش (برای لینک #)', 'default' => '' ),
				),
			),
			'aside'   => array(
				'label'  => 'بخش کناری',
				'fields' => array(
					'media'  => array( 'type' => 'select', 'label' => 'نوع', 'default' => 'image', 'options' => array( 'image' => 'تصویر', 'cards' => 'کارت‌های ویژگی', 'steps' => 'کارت‌های مرحله', 'compare' => 'مقایسه دو کارت', 'tiers' => 'طرح‌ها (برنزی/نقره‌ای/طلایی)', 'stack' => 'دو کادر رنگی', 'none' => 'بدون (متن دوستونه)' ) ),
					'image'  => array( 'type' => 'media', 'label' => 'تصویر', 'default' => 'dining.webp' ),
					'side'   => array( 'type' => 'select', 'label' => 'جای بخش کناری', 'default' => 'end', 'options' => array( 'end' => 'چپ', 'start' => 'راست' ) ),
					'cards'  => array(
						'type'    => 'repeater',
						'label'   => 'کارت‌ها',
						'default' => array(),
						'fields'  => array(
							'icon'  => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'Sparkles' ),
							'title' => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'text'  => array( 'type' => 'textarea', 'label' => 'متن', 'default' => '' ),
							'label' => array( 'type' => 'text', 'label' => 'برچسب کوچک', 'default' => '' ),
						),
					),
					'note'   => array( 'type' => 'text', 'label' => 'یادداشت زیر کارت‌ها', 'default' => '' ),
				),
			),
		);
	}

	public function render( $s ) {
		$bg      = $s['bg'];
		$media   = $s['media'];
		$wrap    = 'panel' === $bg ? 'grid gap-10 rounded-[32px] bg-brand-100 p-6 sm:p-12 lg:grid-cols-2 lg:items-center' : ( 'box' === $bg ? 'grid items-center gap-8 rounded-[32px] border border-line bg-white p-6 sm:p-10 lg:grid-cols-2' : 'grid items-center gap-12 lg:grid-cols-2' );
		$section = in_array( $bg, array( 'panel', 'box' ), true ) ? 'container py-10' : 'py-16 sm:py-24 ' . ( 'white' === $bg ? 'bg-white' : '' );
		?>
		<section<?php echo $s['anchor'] ? ' id="' . esc_attr( $s['anchor'] ) . '"' : ''; ?> class="<?php echo esc_attr( $section ); ?>">
			<div class="<?php echo in_array( $bg, array( 'panel', 'box' ), true ) ? '' : 'container'; ?> <?php echo esc_attr( $wrap ); ?>">
				<div class="<?php echo 'start' === $s['side'] ? 'lg:order-2' : ''; ?>">
					<?php echo sharjban_heading( $s['eyebrow'], $s['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php if ( 'none' !== $media ) : ?>
						<div class="mt-6" data-reveal><?php echo sharjban_rich( $s['text'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
						<?php echo sharjban_button( $s['btn_text'], $s['btn_url'], $s['btn_style'], true, 'mt-4' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					<?php endif; ?>
				</div>
				<?php if ( 'none' === $media ) : ?>
					<div data-reveal><?php echo sharjban_rich( $s['text'] ) . sharjban_button( $s['btn_text'], $s['btn_url'], $s['btn_style'], true, 'mt-2' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
				<?php else : ?>
					<div class="<?php echo 'start' === $s['side'] ? 'lg:order-1' : ''; ?>" data-reveal><?php $this->aside( $s ); ?></div>
				<?php endif; ?>
			</div>
		</section>
		<?php
	}

	private function aside( $s ) {
		$cards = (array) $s['cards'];
		switch ( $s['media'] ) {
			case 'image':
				echo sharjban_img( $s['image'], 'h-[360px] w-full rounded-[32px] sm:h-[440px]', $s['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				break;
			case 'cards':
				echo '<div class="grid gap-4 sm:grid-cols-2">';
				foreach ( $cards as $i => $c ) {
					$dark = 0 === $i;
					echo '<div class="rounded-[28px] p-6 ' . ( $dark ? 'bg-brand-800 text-white' : 'border border-line bg-white' ) . '">' . sharjban_icon_tile( $c['icon'], $dark ? 'lime' : 'mint' ) . '<h3 class="mt-5 text-lg ' . ( $dark ? 'text-white' : '' ) . '">' . esc_html( $c['title'] ) . '</h3><p class="mt-1 text-[14px] leading-7 ' . ( $dark ? 'text-white/70' : 'text-muted' ) . '">' . esc_html( $c['text'] ) . '</p></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</div>';
				break;
			case 'steps':
				echo '<ol class="grid grid-cols-2 gap-3">';
				foreach ( $cards as $c ) {
					echo '<li class="relative rounded-3xl bg-cream p-5">' . ( $c['label'] ? '<span class="absolute end-4 top-4 text-[12px] font-bold text-brand-500">' . esc_html( $c['label'] ) . '</span>' : '' ) . sharjban_icon_tile( $c['icon'], 'dark', 'h-11 w-11 rounded-xl' ) . '<div class="mt-4 font-bold leading-7 text-brand-800">' . esc_html( $c['title'] ) . '</div></li>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</ol>';
				break;
			case 'compare':
				echo '<div class="grid grid-cols-2 gap-3">';
				foreach ( $cards as $i => $c ) {
					$dark = 0 === $i;
					echo '<div class="rounded-[28px] p-6 ' . ( $dark ? 'bg-brand-800 text-white' : 'bg-cream ring-1 ring-line' ) . '">' . sharjban_icon( $c['icon'], 'h-8 w-8 ' . ( $dark ? 'text-lime' : 'text-brand-800' ) ) . '<h3 class="mt-4 text-lg ' . ( $dark ? 'text-white' : '' ) . '">' . esc_html( $c['title'] ) . '</h3><p class="mt-2 text-[14px] leading-7 ' . ( $dark ? 'text-white/70' : 'text-muted' ) . '">' . esc_html( $c['text'] ) . '</p></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</div>';
				break;
			case 'tiers':
				$grad = array( 'from-[#e9d3bf] to-[#c99a73]', 'from-[#eef0f0] to-[#b8bfbd] sm:-mt-3', 'from-[#f7eab0] to-[#d8b24c] sm:-mt-6' );
				echo '<div class="grid grid-cols-3 gap-3">';
				foreach ( $cards as $i => $c ) {
					echo '<div class="rounded-[28px] bg-gradient-to-b p-5 text-center ' . esc_attr( $grad[ $i % 3 ] ) . '">' . sharjban_icon( $c['icon'] ? $c['icon'] : 'Medal', 'mx-auto h-9 w-9 text-brand-900/70' ) . '<div class="mt-3 text-[13px] text-brand-900/70">' . esc_html( $c['label'] ) . '</div><div class="text-xl font-extrabold text-brand-900">' . esc_html( $c['title'] ) . '</div><div class="mt-6 space-y-1.5"><div class="mx-auto h-2 w-[75%] rounded-full bg-white/50"></div><div class="mx-auto h-2 w-[60%] rounded-full bg-white/50"></div><div class="mx-auto h-2 w-[90%] rounded-full bg-white/50"></div></div></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</div>';
				break;
			case 'stack':
				echo '<div class="grid gap-3">';
				foreach ( $cards as $i => $c ) {
					$dark = 0 === $i % 2;
					echo '<div class="rounded-3xl p-5 ' . ( $dark ? 'bg-brand-800 text-white' : 'bg-lime text-brand-900' ) . '"><div class="text-[13px] ' . ( $dark ? 'text-lime' : 'opacity-70' ) . '">' . esc_html( $c['title'] ) . '</div><div class="mt-1 font-semibold">' . esc_html( $c['text'] ) . '</div></div>';
				}
				echo '</div>';
				break;
		}
		if ( $s['note'] ) {
			echo '<p class="mt-3 flex items-center gap-2 rounded-2xl bg-lime/40 px-4 py-3 text-[14px] font-semibold text-brand-900">' . sharjban_icon( 'Info', 'h-4 w-4 shrink-0' ) . esc_html( $s['note'] ) . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	}
}
