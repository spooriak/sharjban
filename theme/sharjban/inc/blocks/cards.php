<?php
/**
 * ویجت: شبکه کارت‌ها (آیکون‌دار، تصویری، ساختمانی) — پرکاربردترین ویجت.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Cards extends Sharjban_Block {
	public $name  = 'sb-cards';
	public $title = 'شبکه کارت‌ها (شارژبان)';
	public $icon  = 'eicon-posts-grid';

	public function fields() {
		return array(
			'heading' => array(
				'label'  => 'تیتر بخش',
				'fields' => array(
					'eyebrow'   => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'مسیر مناسب ساختمان شما' ),
					'title'     => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'ساختمان شما چند واحد است؟' ),
					'desc'      => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'یکی از گزینه‌ها را انتخاب کنید تا مستقیماً دغدغه‌ها و راهکارهای مناسب همان ساختمان را ببینید.' ),
					'layout'    => array( 'type' => 'select', 'label' => 'چیدمان تیتر', 'default' => 'split', 'options' => array( 'start' => 'راست‌چین', 'center' => 'وسط‌چین', 'split' => 'تیتر و توضیح در دو طرف' ) ),
					'btn_text'  => array( 'type' => 'text', 'label' => 'دکمه کنار تیتر', 'default' => 'مقایسه اشتراک‌ها' ),
					'btn_url'   => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '{{link:pricing}}' ),
					'bg'        => array( 'type' => 'select', 'label' => 'پس‌زمینه بخش', 'default' => 'white', 'options' => array( 'none' => 'بدون رنگ', 'white' => 'سفید' ) ),
					'anchor'    => array( 'type' => 'text', 'label' => 'شناسه بخش (برای لینک #)', 'default' => '' ),
				),
			),
			'cards'   => array(
				'label'  => 'کارت‌ها',
				'fields' => array(
					'style'   => array( 'type' => 'select', 'label' => 'سبک کارت', 'default' => 'building', 'options' => array( 'icon' => 'آیکون‌دار', 'image' => 'تصویری', 'building' => 'ساختمانی (تصویرسازی)' ) ),
					'columns' => array( 'type' => 'select', 'label' => 'تعداد ستون', 'default' => '3', 'options' => array( '2' => '۲', '3' => '۳', '4' => '۴' ) ),
					'items'   => array(
						'type'    => 'repeater',
						'label'   => 'کارت‌ها',
						'default' => array(
							array( 'number' => '۰۱', 'art' => 'small', 'kicker' => 'ساختمان جمع‌وجور', 'title' => '۱ الی ۳۰ واحد', 'text' => 'مدیریت ساده شارژ، بدهی‌ها و ارتباط با ساکنین', 'link_url' => '{{link:pricing}}?units=20' ),
							array( 'number' => '۰۲', 'art' => 'medium', 'kicker' => 'مجتمع متوسط', 'title' => '۳۱ الی ۱۰۰ واحد', 'text' => 'نظم مالی، گزارش‌گیری و کاهش پیگیری‌های دستی', 'link_url' => '{{link:pricing}}?units=60' ),
							array( 'number' => '۰۳', 'art' => 'large', 'kicker' => 'برج و مجتمع بزرگ', 'title' => 'بیش از ۱۰۰ واحد', 'text' => 'کنترل متمرکز، گزارش‌های دقیق و مدیریت حرفه‌ای مجتمع', 'link_url' => '{{link:pricing}}?units=150' ),
						),
						'fields'  => array(
							'title'         => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'text'          => array( 'type' => 'textarea', 'label' => 'متن', 'default' => '' ),
							'kicker'        => array( 'type' => 'text', 'label' => 'برچسب بالای عنوان', 'default' => '' ),
							'icon'          => array( 'type' => 'icon', 'label' => 'آیکون', 'default' => 'Sparkles' ),
							'image'         => array( 'type' => 'media', 'label' => 'تصویر (سبک تصویری/ساختمانی)', 'default' => '' ),
							'art'           => array( 'type' => 'select', 'label' => 'تصویرسازی ساختمان', 'default' => 'small', 'options' => array( 'small' => 'کوچک', 'medium' => 'متوسط', 'large' => 'برج' ) ),
							'number'        => array( 'type' => 'text', 'label' => 'شماره', 'default' => '' ),
							'chip'          => array( 'type' => 'text', 'label' => 'برچسب گوشه کارت', 'default' => '' ),
							'value'         => array( 'type' => 'text', 'label' => 'متن پررنگ پایین (مثلاً شماره تماس)', 'default' => '' ),
							'footer_label'  => array( 'type' => 'text', 'label' => 'کادر پایین: عنوان', 'default' => '' ),
							'footer_value'  => array( 'type' => 'text', 'label' => 'کادر پایین: مقدار', 'default' => '' ),
							'note'          => array( 'type' => 'text', 'label' => 'یادداشت پایین کارت', 'default' => '' ),
							'link_text'     => array( 'type' => 'text', 'label' => 'متن لینک/دکمه', 'default' => '' ),
							'link_url'      => array( 'type' => 'url', 'label' => 'لینک', 'default' => '' ),
							'link_style'    => array( 'type' => 'select', 'label' => 'نوع لینک', 'default' => 'card', 'options' => array( 'card' => 'کل کارت قابل کلیک', 'inline' => 'لینک متنی', 'button' => 'دکمه', 'download' => 'دکمه دانلود' ) ),
							'tone'          => array( 'type' => 'select', 'label' => 'رنگ کارت', 'default' => 'white', 'options' => array( 'white' => 'سفید', 'dark' => 'سبز تیره', 'lime' => 'لایم', 'cream' => 'کرم' ) ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		$cols = array(
			'2' => 'md:grid-cols-2',
			'3' => 'md:grid-cols-3',
			'4' => 'sm:grid-cols-2 lg:grid-cols-4',
		);
		?>
		<section<?php echo $s['anchor'] ? ' id="' . esc_attr( $s['anchor'] ) . '"' : ''; ?> class="<?php echo 'white' === $s['bg'] ? 'bg-white' : ''; ?> py-16 sm:py-24">
			<div class="container">
				<?php $this->heading( $s ); ?>
				<div class="grid gap-5 <?php echo esc_attr( isset( $cols[ $s['columns'] ] ) ? $cols[ $s['columns'] ] : $cols['3'] ); ?> <?php echo ( $s['title'] || $s['eyebrow'] ) ? 'mt-12' : ''; ?>">
					<?php
					foreach ( (array) $s['items'] as $item ) {
						$item = array_merge( array( 'title' => '', 'text' => '', 'kicker' => '', 'icon' => 'Sparkles', 'image' => '', 'art' => 'small', 'number' => '', 'chip' => '', 'value' => '', 'footer_label' => '', 'footer_value' => '', 'note' => '', 'link_text' => '', 'link_url' => '', 'link_style' => 'card', 'tone' => 'white' ), $item );
						$this->card( $s['style'], $item );
					}
					?>
				</div>
			</div>
		</section>
		<?php
	}

	private function heading( $s ) {
		if ( ! $s['title'] && ! $s['eyebrow'] ) {
			return;
		}
		if ( 'split' === $s['layout'] ) {
			echo '<div class="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">' . sharjban_heading( $s['eyebrow'], $s['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			if ( $s['desc'] || $s['btn_text'] ) {
				echo '<div class="max-w-sm" data-reveal>' . ( $s['desc'] ? '<p class="leading-8 text-muted">' . esc_html( $s['desc'] ) . '</p>' : '' ) . sharjban_button( $s['btn_text'], $s['btn_url'], 'outline', true, 'mt-5' ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
			echo '</div>';
			return;
		}
		echo sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'], $s['layout'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		if ( $s['btn_text'] ) {
			echo '<div class="mt-6 ' . ( 'center' === $s['layout'] ? 'text-center' : '' ) . '">' . sharjban_button( $s['btn_text'], $s['btn_url'], 'outline' ) . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		}
	}

	private function card( $style, $it ) {
		$is_card_link = 'card' === $it['link_style'] && sharjban_url( $it['link_url'] );
		$tag          = $is_card_link ? 'a' : 'div';
		$attrs        = $is_card_link ? sharjban_link_attrs( $it['link_url'] ) : '';

		if ( 'image' === $style || 'building' === $style ) {
			echo '<' . $tag . $attrs . ' class="group flex flex-col rounded-[28px] border border-line ' . ( 'image' === $style ? 'bg-cream' : 'bg-white' ) . ' p-2.5 transition hover:-translate-y-1 hover:shadow-float" data-reveal>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			echo '<div class="relative overflow-hidden rounded-[22px]">';
			if ( 'building' === $style && empty( $it['image']['url'] ) ) {
				echo sharjban_building_art( $it['art'], 'aspect-[16/11] w-full transition duration-500 group-hover:scale-105' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} else {
				echo sharjban_img( $it['image'], ( 'image' === $style ? 'aspect-[4/3]' : 'aspect-[16/11]' ) . ' w-full transition duration-500 group-hover:scale-105', $it['title'], false, 'medium_large' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
			if ( 'image' === $style && $it['chip'] ) {
				echo '<span class="absolute end-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[12px] font-bold text-brand-800">' . sharjban_icon( $it['icon'], 'h-3.5 w-3.5' ) . esc_html( $it['chip'] ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
			if ( $it['number'] ) {
				echo '<span class="absolute end-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[12px] font-bold text-brand-800">' . esc_html( $it['number'] ) . '</span>';
			}
			echo '</div>';
			if ( 'building' === $style ) {
				echo '<div class="flex items-start justify-between gap-4 p-4 pt-5"><div>';
				echo $it['kicker'] ? '<div class="text-[13px] font-semibold text-brand-500">' . esc_html( $it['kicker'] ) . '</div>' : '';
				echo '<h3 class="mt-1 text-xl">' . esc_html( $it['title'] ) . '</h3><p class="mt-2 text-[14px] leading-7 text-muted">' . esc_html( $it['text'] ) . '</p></div>';
				echo '<span class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lime text-brand-900 transition-transform group-hover:-rotate-45">' . sharjban_icon( 'ArrowUpLeft', 'h-4 w-4' ) . '</span></div>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} else {
				echo '<div class="flex flex-1 flex-col p-4 pt-5"><h3 class="text-[19px] leading-8">' . esc_html( $it['title'] ) . '</h3><p class="mt-2 flex-1 text-[14px] leading-7 text-muted">' . esc_html( $it['text'] ) . '</p>';
				if ( $it['link_text'] ) {
					echo '<span class="mt-5 inline-flex items-center gap-2 text-[14px] font-bold text-brand-800">' . esc_html( $it['link_text'] ) . sharjban_icon( 'ArrowLeft', 'h-4 w-4 transition group-hover:-translate-x-1' ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				}
				echo '</div>';
			}
			echo '</' . $tag . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			return;
		}

		// کارت آیکون‌دار
		$tone  = $it['tone'];
		$dark  = 'dark' === $tone;
		$boxes = array(
			'white' => 'border border-line bg-white',
			'dark'  => 'bg-brand-800 text-white',
			'lime'  => 'bg-lime',
			'cream' => 'bg-cream ring-1 ring-line',
		);
		echo '<' . $tag . $attrs . ' class="group flex flex-col rounded-[28px] p-6 sm:p-7 ' . ( isset( $boxes[ $tone ] ) ? $boxes[ $tone ] : $boxes['white'] ) . ( $is_card_link ? ' transition hover:-translate-y-1 hover:shadow-float' : '' ) . '" data-reveal>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo '<div class="flex items-center justify-between gap-3">' . sharjban_icon_tile( $it['icon'], $dark ? 'lime' : ( 'lime' === $tone ? 'dark' : 'mint' ) ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		if ( $it['chip'] ) {
			echo '<span class="rounded-full px-3 py-1 text-[12px] font-semibold ' . ( $dark ? 'bg-white/10 text-white/80' : 'bg-cream text-muted' ) . '">' . esc_html( $it['chip'] ) . '</span>';
		} elseif ( $it['number'] ) {
			echo '<span class="text-4xl font-extrabold ' . ( $dark ? 'text-white/15' : 'text-brand-100' ) . '">' . esc_html( $it['number'] ) . '</span>';
		}
		echo '</div>';
		if ( $it['kicker'] ) {
			echo '<div class="mt-6 text-[13px] font-semibold ' . ( $dark ? 'text-lime' : 'text-brand-500' ) . '">' . esc_html( $it['kicker'] ) . '</div>';
		}
		echo '<h3 class="' . ( $it['kicker'] ? 'mt-1' : 'mt-6' ) . ' text-lg leading-8 sm:text-xl ' . ( $dark ? 'text-white' : '' ) . '">' . esc_html( $it['title'] ) . '</h3>';
		if ( $it['text'] ) {
			echo '<p class="mt-2 flex-1 text-[14px] leading-7 ' . ( $dark ? 'text-white/70' : ( 'lime' === $tone ? 'text-brand-900/70' : 'text-muted' ) ) . '">' . esc_html( $it['text'] ) . '</p>';
		}
		if ( $it['value'] ) {
			echo '<p class="mt-4 text-lg font-bold ' . ( $dark ? 'text-lime' : 'text-brand-800' ) . '">' . esc_html( $it['value'] ) . '</p>';
		}
		if ( $it['footer_label'] ) {
			echo '<div class="mt-6 flex items-center justify-between rounded-2xl px-4 py-3 ' . ( $dark ? 'bg-white/[0.07]' : 'bg-cream' ) . '"><span class="text-[13px] ' . ( $dark ? 'text-white/60' : 'text-muted' ) . '">' . esc_html( $it['footer_label'] ) . '</span><span class="font-extrabold ' . ( $dark ? 'text-lime' : 'text-brand-800' ) . '">' . esc_html( $it['footer_value'] ) . '</span></div>';
		}
		if ( $it['note'] ) {
			echo '<p class="mt-4 rounded-2xl px-3 py-2 text-[12px] leading-6 ' . ( $dark ? 'bg-white/10 text-white/80' : 'bg-brand-100 text-brand-800' ) . '">' . esc_html( $it['note'] ) . '</p>';
		}
		if ( $it['link_text'] ) {
			if ( 'button' === $it['link_style'] || 'download' === $it['link_style'] ) {
				$dl = 'download' === $it['link_style'];
				echo '<a' . sharjban_link_attrs( $it['link_url'] ) . ( $dl ? ' download' : '' ) . ' class="mt-6 ' . ( $dark ? 'btn-lime' : 'btn-outline' ) . '">' . ( $dl ? sharjban_icon( 'Download' ) : '' ) . esc_html( $it['link_text'] ) . ( $dl ? '' : sharjban_icon( 'ArrowLeft' ) ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} elseif ( 'inline' === $it['link_style'] ) {
				echo '<a' . sharjban_link_attrs( $it['link_url'] ) . ' class="mt-6 inline-flex items-center gap-2 text-[14px] font-bold ' . ( $dark ? 'text-lime' : 'text-brand-800' ) . '">' . esc_html( $it['link_text'] ) . sharjban_icon( 'ArrowLeft' ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			} else {
				echo '<span class="mt-6 inline-flex items-center gap-2 text-[14px] font-bold ' . ( $dark ? 'text-lime' : 'text-brand-800' ) . '">' . sharjban_icon( 'Download' ) . esc_html( $it['link_text'] ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			}
		}
		echo '</' . $tag . '>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
