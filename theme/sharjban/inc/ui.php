<?php
/**
 * اجزای نمایشی مشترک ویجت‌ها (هم‌شکل کامپوننت‌های React).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

/**
 * آدرس یک تصویر داخل قالب.
 */
function sharjban_asset_img( $file ) {
	return SHARJBAN_URI . '/assets/images/' . $file;
}

/**
 * آدرس نهایی یک لینک (رشته یا مقدار کنترل URL المنتور) با پشتیبانی از توکن‌ها:
 * {{link:pricing}} لینک صفحه آماده، {{opt:signup_url}} مقدار سفارشی‌ساز.
 */
function sharjban_url( $value ) {
	$url = is_array( $value ) ? ( isset( $value['url'] ) ? $value['url'] : '' ) : (string) $value;
	return preg_replace_callback(
		'/\{\{(link|opt):([a-z0-9_-]+)\}\}/',
		static function ( $m ) {
			return 'link' === $m[1] ? sharjban_link( $m[2] ) : sharjban_opt( $m[2] );
		},
		$url
	);
}

/**
 * ویژگی‌های لینک (target/rel) از کنترل URL المنتور.
 */
function sharjban_link_attrs( $value ) {
	$attrs = ' href="' . esc_url( sharjban_url( $value ) ) . '"';
	if ( is_array( $value ) && ! empty( $value['is_external'] ) ) {
		$attrs .= ' target="_blank"';
	}
	if ( is_array( $value ) && ! empty( $value['nofollow'] ) ) {
		$attrs .= ' rel="nofollow"';
	}
	return $attrs;
}

/**
 * تصویر از کنترل MEDIA (کتابخانه رسانه یا آدرس).
 */
function sharjban_img( $media, $class = '', $alt = '', $eager = false, $size = 'large' ) {
	$id  = is_array( $media ) && ! empty( $media['id'] ) ? (int) $media['id'] : 0;
	$url = is_array( $media ) ? ( isset( $media['url'] ) ? $media['url'] : '' ) : (string) $media;
	if ( $id && wp_attachment_is_image( $id ) ) {
		return wp_get_attachment_image(
			$id,
			$size,
			false,
			array(
				'class'    => 'object-cover ' . $class,
				'alt'      => $alt,
				'loading'  => $eager ? 'eager' : 'lazy',
				'decoding' => 'async',
			)
		);
	}
	if ( ! $url ) {
		return '';
	}
	if ( false === strpos( $url, '/' ) ) {
		$url = sharjban_asset_img( $url );
	}
	return '<img src="' . esc_url( $url ) . '" alt="' . esc_attr( $alt ) . '" class="object-cover ' . esc_attr( $class ) . '" loading="' . ( $eager ? 'eager' : 'lazy' ) . '" decoding="async">';
}

/**
 * دکمه/لینک با فلش.
 */
function sharjban_button( $text, $url, $variant = 'lime', $arrow = true, $extra = '' ) {
	if ( '' === trim( (string) $text ) ) {
		return '';
	}
	$cls = array(
		'lime'    => 'btn-lime',
		'dark'    => 'btn-dark',
		'outline' => 'btn-outline',
		'light'   => 'btn-ghost-light',
	);
	$out  = '<a' . sharjban_link_attrs( $url ) . ' class="' . esc_attr( ( isset( $cls[ $variant ] ) ? $cls[ $variant ] : 'btn-lime' ) . ' group ' . $extra ) . '">' . esc_html( $text );
	$out .= $arrow ? sharjban_icon( 'ArrowLeft', 'h-4 w-4 transition-transform group-hover:-translate-x-1' ) : '';
	return $out . '</a>';
}

/**
 * برچسب کوچک بالای تیتر.
 */
function sharjban_eyebrow( $text, $light = false, $extra = '' ) {
	if ( '' === trim( (string) $text ) ) {
		return '';
	}
	return '<p class="mb-4 inline-flex items-center gap-2 text-[13px] font-bold ' . ( $light ? 'text-lime' : 'text-brand-800' ) . ' ' . esc_attr( $extra ) . '"><span class="h-1.5 w-1.5 rounded-full ' . ( $light ? 'bg-lime' : 'bg-brand-800' ) . '"></span>' . esc_html( $text ) . '</p>';
}

/**
 * نشان گرد با آیکون.
 */
function sharjban_badge( $text, $icon = '', $light = false, $extra = '' ) {
	if ( '' === trim( (string) $text ) ) {
		return '';
	}
	$out = '<span class="inline-flex items-center gap-2 rounded-full py-1.5 pe-4 ps-1.5 text-[13px] font-semibold ' . ( $light ? 'bg-white/10 text-white ring-1 ring-white/15' : 'bg-brand-100 text-brand-800' ) . ' ' . esc_attr( $extra ) . '">';
	if ( $icon ) {
		$out .= '<span class="grid h-6 w-6 place-items-center rounded-full ' . ( $light ? 'bg-lime text-brand-900' : 'bg-brand-800 text-lime' ) . '">' . sharjban_icon( $icon, 'h-3.5 w-3.5' ) . '</span>';
	}
	return $out . esc_html( $text ) . '</span>';
}

/**
 * کاشی آیکون.
 */
function sharjban_icon_tile( $icon, $tone = 'lime', $extra = '' ) {
	$tones = array(
		'lime'  => 'bg-lime text-brand-900',
		'dark'  => 'bg-brand-800 text-lime',
		'mint'  => 'bg-brand-100 text-brand-800',
		'white' => 'bg-white text-brand-800',
	);
	return '<span class="grid h-12 w-12 shrink-0 place-items-center rounded-2xl ' . ( isset( $tones[ $tone ] ) ? $tones[ $tone ] : $tones['lime'] ) . ' ' . esc_attr( $extra ) . '">' . sharjban_icon( $icon ? $icon : 'Sparkles', 'h-[22px] w-[22px]' ) . '</span>';
}

/**
 * تیتر بخش (برچسب، تیتر، توضیح).
 */
function sharjban_heading( $eyebrow, $title, $desc = '', $align = 'start', $light = false, $extra = '' ) {
	if ( '' === trim( $eyebrow . $title . $desc ) ) {
		return '';
	}
	$center = 'center' === $align;
	$out    = '<div class="' . ( $center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl' ) . ' ' . esc_attr( $extra ) . '" data-reveal>';
	$out   .= sharjban_eyebrow( $eyebrow, $light );
	if ( $title ) {
		$out .= '<h2 class="text-[28px] leading-[1.6] sm:text-4xl sm:leading-[1.55] lg:text-[44px] ' . ( $light ? 'text-white' : '' ) . '">' . esc_html( $title ) . '</h2>';
	}
	if ( $desc ) {
		$out .= '<p class="mt-4 text-[16px] leading-8 sm:text-[17px] ' . ( $light ? 'text-white/70' : 'text-muted' ) . '">' . esc_html( $desc ) . '</p>';
	}
	return $out . '</div>';
}

/**
 * متن چندخطی → آرایه خطوط.
 */
function sharjban_lines( $text ) {
	return array_values( array_filter( array_map( 'trim', preg_split( '/\r\n|\r|\n/', (string) $text ) ), 'strlen' ) );
}

/**
 * پاراگراف‌های متن (ویرایشگر متنی المنتور یا متن ساده).
 */
function sharjban_rich( $html, $class = 'prose-fa' ) {
	if ( '' === trim( (string) $html ) ) {
		return '';
	}
	return '<div class="' . esc_attr( $class ) . '">' . wp_kses_post( wpautop( $html ) ) . '</div>';
}

/**
 * پنج ستاره.
 */
function sharjban_stars( $class = 'text-brand-800' ) {
	$star = sharjban_icon( 'Star', 'h-4 w-4 fill-current' );
	return '<span class="flex gap-0.5 ' . esc_attr( $class ) . '" aria-label="۵ ستاره">' . str_repeat( $star, 5 ) . '</span>';
}

/**
 * تیتر با هایلایت لایم روی بخشی از آن.
 */
function sharjban_highlight_title( $before, $highlight, $after = '' ) {
	$out = esc_html( $before );
	if ( $highlight ) {
		$out .= ' <span class="relative inline-block whitespace-nowrap"><span class="absolute inset-x-[-0.15em] bottom-[0.08em] top-[0.22em] rounded-xl bg-lime" aria-hidden="true"></span><span class="relative">' . esc_html( $highlight ) . '</span></span>';
	}
	return $out . ( $after ? ' ' . esc_html( $after ) : '' );
}

/**
 * نشان (لوگوی) شارژبان.
 */
function sharjban_logo_mark( $class = 'h-10 w-10', $dark = false ) {
	$fill = $dark ? '#163b35' : '#d8f36a';
	return '<span class="inline-grid place-items-center rounded-xl ' . ( $dark ? 'bg-lime' : 'bg-brand-800' ) . ' ' . esc_attr( $class ) . '"><svg viewBox="0 0 24 24" class="h-[60%] w-[60%]" aria-hidden="true"><rect x="3" y="11" width="4.5" height="10" rx="1.4" fill="' . $fill . '"/><rect x="9.75" y="6.5" width="4.5" height="14.5" rx="1.4" fill="' . $fill . '"/><rect x="16.5" y="3" width="4.5" height="18" rx="1.4" fill="' . $fill . '"/></svg></span>';
}

/**
 * تصویرسازی ساختمان (کوچک، متوسط، بزرگ).
 */
function sharjban_building_art( $size = 'small', $class = '' ) {
	$win = static function ( $x, $y, $cols, $rows, $lit, $w = 10, $h = 12, $gx = 6, $gy = 8 ) {
		$o = '';
		for ( $r = 0; $r < $rows; $r++ ) {
			for ( $c = 0; $c < $cols; $c++ ) {
				$i  = $r * $cols + $c;
				$o .= '<rect x="' . ( $x + $c * ( $w + $gx ) ) . '" y="' . ( $y + $r * ( $h + $gy ) ) . '" width="' . $w . '" height="' . $h . '" rx="2" fill="' . ( in_array( $i, $lit, true ) ? '#d8f36a' : 'rgba(255,255,255,.22)' ) . '"/>';
			}
		}
		return $o;
	};
	$g = '';
	if ( 'medium' === $size ) {
		$g = '<rect x="54" y="92" width="86" height="108" rx="6" fill="#1f4a41"/>' . $win( 66, 104, 4, 4, array( 2, 9, 12 ), 9, 11, 9, 9 ) . '<rect x="150" y="54" width="112" height="146" rx="6" fill="#163b35"/>' . $win( 164, 68, 5, 6, array( 0, 8, 14, 21, 27 ), 10, 11, 8, 9 ) . '<rect x="196" y="172" width="22" height="28" rx="3" fill="#d8f36a"/>';
	} elseif ( 'large' === $size ) {
		$g = '<rect x="44" y="104" width="64" height="96" rx="6" fill="#2a5c50"/>' . $win( 54, 116, 3, 4, array( 4, 9 ), 9, 10, 8, 9 ) . '<rect x="120" y="22" width="82" height="178" rx="6" fill="#163b35"/><rect x="150" y="8" width="22" height="16" rx="3" fill="#163b35"/>' . $win( 131, 36, 4, 9, array( 1, 6, 11, 17, 22, 28, 33 ), 9, 10, 8, 8 ) . '<rect x="214" y="70" width="70" height="130" rx="6" fill="#1f4a41"/>' . $win( 224, 82, 3, 6, array( 2, 7, 13 ), 10, 10, 8, 9 );
	} else {
		$g = '<rect x="106" y="86" width="108" height="114" rx="6" fill="#163b35"/><rect x="98" y="78" width="124" height="14" rx="4" fill="#1f4a41"/>' . $win( 118, 102, 5, 3, array( 1, 7, 13 ), 10, 12, 8, 8 ) . '<rect x="148" y="166" width="24" height="34" rx="3" fill="#d8f36a"/>';
	}
	return '<svg viewBox="0 0 320 220" class="' . esc_attr( $class ) . '" role="img" aria-label="' . esc_attr__( 'تصویر ساختمان', 'sharjban' ) . '"><rect width="320" height="220" fill="#ddede7"/><circle cx="262" cy="52" r="26" fill="#d8f36a" opacity=".9"/><path d="M0 196 Q80 184 160 192 T320 188 V220 H0Z" fill="#bcd9ce"/>' . $g . '</svg>';
}

/**
 * ماکاپ گوشی با نمای پنل.
 */
function sharjban_phone_mock( $variant = 'resident', $class = '' ) {
	$rows = 'resident' === $variant
		? array( array( 'Receipt', 'شارژ مهر ۱۴۰۵', 'سررسید ۵ مهر', '۱٬۲۵۰٬۰۰۰' ), array( 'CheckCircle2', 'شارژ شهریور', 'پرداخت شد', '۱٬۲۰۰٬۰۰۰' ), array( 'BellRing', 'سرویس آسانسور', 'اطلاعیه مدیر', 'جدید' ) )
		: array( array( 'Wallet', 'دریافتی‌های این ماه', '۳۸ از ۴۲ واحد', '۴۶٬۸۰۰٬۰۰۰' ), array( 'Receipt', 'هزینه نظافت', 'ثبت‌شده', '۳٬۰۰۰٬۰۰۰' ), array( 'PieChart', 'گزارش ماهانه', 'آماده دانلود', 'PDF' ) );
	ob_start();
	?>
	<div class="relative mx-auto w-[270px] rounded-[44px] bg-brand-950 p-2.5 shadow-float <?php echo esc_attr( $class ); ?>">
		<div class="absolute start-1/2 top-4 z-10 h-5 w-24 -translate-x-1/2 rounded-full bg-brand-950"></div>
		<div class="overflow-hidden rounded-[36px] bg-cream">
			<div class="bg-brand-800 px-4 pb-6 pt-10 text-white">
				<div class="flex items-center justify-between">
					<div class="flex items-center gap-2"><?php echo sharjban_logo_mark( 'h-7 w-7', true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><span class="text-[13px] font-bold">برج سپهر · واحد ۱۲</span></div>
					<?php echo sharjban_icon( 'Bell', 'h-4 w-4 text-white/70' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				</div>
				<div class="mt-5 text-[11px] text-white/60"><?php echo 'resident' === $variant ? 'بدهی شما' : 'موجودی صندوق ساختمان'; ?></div>
				<div class="mt-1 text-2xl font-extrabold text-lime"><?php echo 'resident' === $variant ? '۱٬۲۵۰٬۰۰۰' : '۸۴٬۳۲۰٬۰۰۰'; ?> <span class="text-[12px] font-normal text-white/70">تومان</span></div>
				<?php if ( 'resident' === $variant ) : ?>
					<div class="mt-3 flex items-center justify-center gap-1.5 rounded-xl bg-lime py-2 text-[12px] font-bold text-brand-900"><?php echo sharjban_icon( 'CreditCard', 'h-3.5 w-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>پرداخت آنلاین</div>
				<?php endif; ?>
			</div>
			<div class="-mt-3 space-y-2 rounded-t-3xl bg-cream p-3">
				<?php foreach ( $rows as $r ) : ?>
					<div class="flex items-center gap-2.5 rounded-2xl bg-white p-2.5">
						<span class="grid h-8 w-8 place-items-center rounded-xl bg-brand-100 text-brand-800"><?php echo sharjban_icon( $r[0], 'h-4 w-4' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
						<div class="flex-1 leading-tight"><div class="text-[12px] font-bold text-brand-800"><?php echo esc_html( $r[1] ); ?></div><div class="text-[10px] text-muted"><?php echo esc_html( $r[2] ); ?></div></div>
						<span class="text-[11px] font-bold text-brand-800"><?php echo esc_html( $r[3] ); ?></span>
					</div>
				<?php endforeach; ?>
				<div class="mt-1 flex justify-around rounded-2xl bg-white py-2.5 text-brand-800/50"><?php echo sharjban_icon( 'Home', 'h-4 w-4 text-brand-800' ) . sharjban_icon( 'Receipt', 'h-4 w-4' ) . sharjban_icon( 'BellRing', 'h-4 w-4' ) . sharjban_icon( 'User', 'h-4 w-4' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
			</div>
		</div>
	</div>
	<?php
	return ob_get_clean();
}

/**
 * جزیره React (ویجت تعاملی) با تنظیمات.
 */
function sharjban_island( $name, $props, $fallback = '', $extra = '' ) {
	return '<div data-sb-island="' . esc_attr( $name ) . '" data-props="' . esc_attr( wp_json_encode( $props ) ) . '" class="' . esc_attr( $extra ) . '">' . $fallback . '</div>';
}

/**
 * فهرست آیکون‌های قابل انتخاب در المنتور.
 */
function sharjban_icon_options() {
	static $opts = null;
	if ( null === $opts ) {
		$file  = SHARJBAN_DIR . '/parts/icons.json';
		$names = file_exists( $file ) ? array_keys( (array) json_decode( file_get_contents( $file ), true ) ) : array(); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$opts  = array_combine( $names, $names );
	}
	return $opts;
}

/**
 * عدد با جداکننده هزارگان و ارقام فارسی.
 */
function sharjban_number( $n ) {
	return sharjban_fa_digits( number_format( (float) $n, 0, '.', '٬' ) );
}
