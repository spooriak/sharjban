<?php
/**
 * ویجت: پلن‌های اشتراک (خلاصه یا محاسبه‌گر تعاملی قیمت).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Pricing extends Sharjban_Block {
	public $name  = 'sb-pricing';
	public $title = 'پلن‌های اشتراک (شارژبان)';
	public $icon  = 'eicon-price-table';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'تنظیمات',
				'fields' => array(
					'mode'       => array( 'type' => 'select', 'label' => 'حالت', 'default' => 'summary', 'options' => array( 'summary' => 'خلاصه پلن‌ها', 'calculator' => 'محاسبه‌گر قیمت (تعداد واحد و دوره)' ) ),
					'eyebrow'    => array( 'type' => 'text', 'label' => 'برچسب', 'default' => 'اشتراک مقرون‌به‌صرفه' ),
					'title'      => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'پلن مناسب ساختمانت را انتخاب کن' ),
					'desc'       => array( 'type' => 'textarea', 'label' => 'توضیح', 'default' => 'مبلغ اشتراک نسبت به تعداد واحد محاسبه می‌شود. اشتراک برای کل اعضای ساختمان است.' ),
					'plans_note' => array( 'type' => 'text', 'label' => 'پلن‌ها و قیمت‌ها', 'default' => '', 'description' => 'نام پلن‌ها، قیمت هر واحد، امکانات و تخفیف‌ها از «شارژبان ← تنظیمات ← پلن‌ها و قیمت‌ها» در پیشخوان ویرایش می‌شوند تا در همه صفحات و مرحله پرداخت یکسان باشند.' ),
					'btn_text'   => array( 'type' => 'text', 'label' => 'دکمه پلن‌های پولی (حالت خلاصه)', 'default' => 'محاسبه قیمت' ),
					'btn_url'    => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '{{link:pricing}}' ),
					'footnote'   => array( 'type' => 'text', 'label' => 'یادداشت زیر پلن‌ها', 'default' => 'قیمت‌ها با تخفیف ۲۰٪ اشتراک ۱۲ ماهه نمایش داده شده‌اند؛ ۱۰٪ مالیات بر ارزش افزوده به مبلغ اضافه می‌شود.' ),
					'hint'       => array( 'type' => 'textarea', 'label' => 'راهنمای تعداد واحد (حالت محاسبه‌گر)', 'default' => 'اشتراک برای ساختمان محاسبه می‌شود؛ تعداد ساکنان را به جای تعداد واحدها وارد نکنید. مثلاً مدیر یک ساختمان ۱۲ واحدی باید عدد ۱۲ را وارد کند.' ),
					'anchor'     => array( 'type' => 'text', 'label' => 'شناسه بخش', 'default' => 'plans' ),
				),
			),
		);
	}

	private function plan_props( $s ) {
		$out      = array();
		$checkout = sharjban_link( 'checkout' );
		foreach ( sharjban_get_plans() as $p ) {
			$paid  = $p['rate'] > 0;
			$out[] = array(
				'key'      => $p['key'],
				'name'     => $p['name'],
				'tag'      => $p['tag'],
				'rate'     => $p['rate'],
				'featured' => $p['featured'],
				'includes' => $p['includes'],
				'features' => $p['features'],
				'cta'      => $paid ? 'خرید اشتراک' : 'شروع رایگان',
				'ctaUrl'   => $paid ? add_query_arg( 'plan', $p['key'], $checkout ) : sharjban_opt( 'signup_url' ),
				'checkout' => $paid,
			);
		}
		return $out;
	}

	public function render( $s ) {
		$plans = $this->plan_props( $s );
		$periods = sharjban_periods();
		$d12     = (float) $periods[12];
		ob_start();
		?>
		<div class="mt-12 grid gap-5 lg:grid-cols-3">
			<?php foreach ( $plans as $p ) : ?>
				<?php $dark = $p['featured']; ?>
				<div class="flex flex-col rounded-[28px] p-7 sm:p-8 <?php echo $dark ? 'bg-brand-800 text-white lg:-my-3 lg:py-11' : 'border border-line bg-white'; ?>" data-reveal>
					<div class="flex items-center justify-between gap-2">
						<h3 class="text-xl <?php echo $dark ? 'text-white' : ''; ?>"><?php echo esc_html( $p['name'] ); ?></h3>
						<?php if ( $dark && $p['tag'] ) : ?>
							<span class="flex items-center gap-1 rounded-full bg-lime px-3 py-1 text-[12px] font-bold text-brand-900"><?php echo sharjban_icon( 'Star', 'h-3.5 w-3.5' ) . esc_html( $p['tag'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
						<?php endif; ?>
					</div>
					<p class="mt-2 text-[14px] <?php echo $dark ? 'text-white/60' : 'text-muted'; ?>"><?php echo esc_html( $dark ? 'برای بیشتر ساختمان‌ها' : $p['tag'] ); ?></p>
					<div class="mt-6 flex items-end gap-2 border-b pb-6 <?php echo $dark ? 'border-white/10' : 'border-line'; ?>">
						<span class="text-4xl font-extrabold sm:text-5xl <?php echo $dark ? 'text-lime' : 'text-brand-800'; ?>"><?php echo $p['rate'] ? esc_html( sharjban_number( round( $p['rate'] * ( 1 - $d12 / 100 ) ) ) ) : 'رایگان'; ?></span>
						<?php if ( $p['rate'] ) : ?>
							<span class="pb-1.5 text-[13px] <?php echo $dark ? 'text-white/60' : 'text-muted'; ?>">تومان / هر واحد ماهانه</span>
						<?php endif; ?>
					</div>
					<ul class="mt-6 flex-1 space-y-3.5">
						<?php foreach ( array_slice( $p['features'], 0, 5 ) as $f ) : ?>
							<li class="flex items-center gap-3 text-[15px]"><span class="grid h-6 w-6 shrink-0 place-items-center rounded-full <?php echo $dark ? 'bg-white/10 text-lime' : 'bg-brand-100 text-brand-800'; ?>"><?php echo sharjban_icon( 'Check', 'h-3.5 w-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span><?php echo esc_html( $f ); ?></li>
						<?php endforeach; ?>
					</ul>
					<?php
					$text = $p['rate'] ? $s['btn_text'] : $p['cta'];
					$url  = $p['rate'] ? $s['btn_url'] : $p['ctaUrl'];
					if ( $p['rate'] && '' === trim( (string) $text ) ) {
						$text = $p['cta'];
						$url  = $p['ctaUrl'];
					}
					if ( 'calculator' === $s['mode'] ) {
						$text = $p['cta'];
						$url  = $p['ctaUrl'];
					}
					echo '<a' . sharjban_link_attrs( $url ) . ' class="mt-8 ' . ( $dark ? 'btn-lime' : 'btn-outline' ) . '">' . esc_html( $text ) . sharjban_icon( 'ArrowLeft' ) . '</a>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
					?>
				</div>
			<?php endforeach; ?>
		</div>
		<?php
		$cards = ob_get_clean();

		if ( 'calculator' === $s['mode'] ) {
			$props = array(
				'plans'     => $plans,
				'discounts' => array( 6 => (float) $periods[6], 12 => $d12 ),
				'hint'      => $s['hint'],
				'note'      => $s['footnote'],
			);
			echo sharjban_island( 'pricing', $props, '<section class="container pb-16">' . $cards . '</section>' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
			return;
		}
		echo '<section' . ( $s['anchor'] ? ' id="' . esc_attr( $s['anchor'] ) . '"' : '' ) . ' class="py-16 sm:py-24"><div class="container">' . sharjban_heading( $s['eyebrow'], $s['title'], $s['desc'], 'center' ) . $cards; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
		echo $s['footnote'] ? '<p class="mt-8 text-center text-[13px] text-muted">' . esc_html( $s['footnote'] ) . '</p>' : '';
		echo '</div></section>';
	}
}
