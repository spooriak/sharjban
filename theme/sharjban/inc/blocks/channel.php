<?php
/**
 * ویجت: پست‌های کانال.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Channel extends Sharjban_Block {
	public $name  = 'sb-channel';
	public $title = 'پست‌های کانال (شارژبان)';
	public $icon  = 'eicon-post-list';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'پست‌ها',
				'fields' => array(
					'title'     => array( 'type' => 'text', 'label' => 'تیتر', 'default' => 'آخرین پست‌ها' ),
					'more_text' => array( 'type' => 'text', 'label' => 'دکمه پایین', 'default' => 'مشاهده پست‌های بیشتر' ),
					'more_url'  => array( 'type' => 'url', 'label' => 'لینک دکمه', 'default' => '{{opt:login_url}}' ),
					'posts'     => array(
						'type'    => 'repeater',
						'label'   => 'پست‌ها',
						'default' => array(
							array( 'author' => 'شارژبان', 'official' => true, 'date' => '۲۱ شهریور ۱۴۰۵', 'likes' => 81, 'image' => 'lobby.webp', 'tag' => 'قانون و مشاعات', 'title' => 'مشاعات، انباری شخصی هیچ واحدی نیست!', 'body' => 'طبق ماده ۳ آیین‌نامه اجرایی قانون تملک آپارتمان‌ها، بخش‌هایی که استفاده از آن‌ها منحصر به یک واحد نیست، جزو قسمت‌های مشترک ساختمان محسوب می‌شوند.' ),
						),
						'fields'  => array(
							'author'   => array( 'type' => 'text', 'label' => 'نویسنده', 'default' => '' ),
							'official' => array( 'type' => 'switch', 'label' => 'حساب رسمی (لوگو و تیک)', 'default' => false ),
							'date'     => array( 'type' => 'text', 'label' => 'تاریخ', 'default' => '' ),
							'likes'    => array( 'type' => 'number', 'label' => 'تعداد پسند', 'default' => 0 ),
							'tag'      => array( 'type' => 'text', 'label' => 'برچسب', 'default' => '' ),
							'image'    => array( 'type' => 'media', 'label' => 'تصویر', 'default' => '' ),
							'title'    => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'body'     => array( 'type' => 'textarea', 'label' => 'متن', 'default' => '', 'rows' => 8 ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		$posts = (array) $s['posts'];
		?>
		<section class="container pb-16">
			<div class="mb-6 flex items-center justify-between">
				<h2 class="text-2xl"><?php echo esc_html( $s['title'] ); ?></h2>
				<span class="rounded-full bg-white px-4 py-1.5 text-[13px] font-semibold text-brand-800 ring-1 ring-line"><?php echo esc_html( sharjban_fa_digits( count( $posts ) ) ); ?> پست</span>
			</div>
			<div class="space-y-5">
				<?php foreach ( $posts as $i => $p ) : ?>
					<article id="post-<?php echo (int) ( $i + 1 ); ?>" class="grid overflow-hidden rounded-[32px] border border-line bg-white md:grid-cols-[300px_1fr]" data-reveal>
						<?php echo sharjban_img( $p['image'], 'h-56 w-full md:h-full', $p['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
						<div class="p-6 sm:p-8">
							<div class="flex items-center gap-3">
								<?php echo self::on( $p['official'] ) ? sharjban_logo_mark( 'h-10 w-10' ) : '<span class="grid h-10 w-10 place-items-center rounded-xl bg-brand-100 font-bold text-brand-800">' . esc_html( mb_substr( $p['author'], 0, 1 ) ) . '</span>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
								<div class="flex-1"><div class="flex items-center gap-1 font-bold text-brand-800"><?php echo esc_html( $p['author'] ) . ( self::on( $p['official'] ) ? sharjban_icon( 'BadgeCheck', 'h-4 w-4 text-brand-500' ) : '' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div><div class="text-[12px] text-muted"><?php echo esc_html( $p['date'] ); ?></div></div>
								<?php if ( $p['tag'] ) : ?><span class="rounded-full bg-cream px-3 py-1 text-[12px] font-semibold text-brand-800"><?php echo esc_html( $p['tag'] ); ?></span><?php endif; ?>
							</div>
							<h2 class="mt-5 text-xl leading-9 sm:text-2xl"><?php echo esc_html( $p['title'] ); ?></h2>
							<p class="mt-3 line-clamp-3 leading-8 text-muted" data-sb-body><?php echo esc_html( $p['body'] ); ?></p>
							<div class="mt-5 flex items-center justify-between border-t border-line pt-4">
								<button type="button" data-sb-expand data-more="مشاهده کامل پست" data-less="بستن" class="text-[14px] font-bold text-brand-800 underline decoration-lime decoration-2 underline-offset-4">مشاهده کامل پست</button>
								<button type="button" data-sb-like aria-pressed="false" class="flex items-center gap-1.5 rounded-full bg-cream px-3 py-1.5 text-[13px] font-semibold text-muted transition"><?php echo sharjban_icon( 'Heart' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><span data-count="<?php echo (int) $p['likes']; ?>"><?php echo esc_html( sharjban_fa_digits( (int) $p['likes'] ) ); ?></span> پسند</button>
							</div>
						</div>
					</article>
				<?php endforeach; ?>
			</div>
			<?php if ( $s['more_text'] ) : ?>
				<div class="mt-8 text-center"><?php echo sharjban_button( $s['more_text'], $s['more_url'], 'outline', false ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
			<?php endif; ?>
		</section>
		<?php
	}
}
