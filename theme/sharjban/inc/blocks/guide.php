<?php
/**
 * ویجت: راهنمای گام‌به‌گام با فهرست کناری.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

class Sharjban_Block_Guide extends Sharjban_Block {
	public $name  = 'sb-guide';
	public $title = 'راهنمای گام‌به‌گام (شارژبان)';
	public $icon  = 'eicon-table-of-contents';

	public function fields() {
		return array(
			'content' => array(
				'label'  => 'بخش‌های راهنما',
				'fields' => array(
					'toc_title' => array( 'type' => 'text', 'label' => 'عنوان فهرست', 'default' => 'فهرست آموزش‌ها' ),
					'items'     => array(
						'type'    => 'repeater',
						'label'   => 'بخش‌ها',
						'default' => array(
							array( 'group' => 'شروع کار', 'anchor' => 'getting-started', 'short' => 'شروع کار با شارژبان', 'title' => 'شروع کار با شارژبان و ساخت ساختمان', 'text' => 'اگر به‌تازگی وارد شارژبان شده‌اید، از اینجا شروع کنید.', 'videos' => 'شروع کار با شارژبان و ساخت ساختمان', 'image' => 'living-bright.webp' ),
						),
						'fields'  => array(
							'group'   => array( 'type' => 'text', 'label' => 'گروه', 'default' => '' ),
							'anchor'  => array( 'type' => 'text', 'label' => 'شناسه (برای لینک #)', 'default' => '' ),
							'short'   => array( 'type' => 'text', 'label' => 'عنوان کوتاه در فهرست', 'default' => '' ),
							'title'   => array( 'type' => 'text', 'label' => 'عنوان', 'default' => '' ),
							'text'    => array( 'type' => 'wysiwyg', 'label' => 'متن', 'default' => '' ),
							'tip'     => array( 'type' => 'textarea', 'label' => 'نکته (اختیاری)', 'default' => '' ),
							'videos'  => array( 'type' => 'textarea', 'label' => 'ویدیوها (هر خط: عنوان|لینک ویدیو)', 'default' => '' ),
							'image'   => array( 'type' => 'media', 'label' => 'تصویر / کاور ویدیو', 'default' => '' ),
						),
					),
				),
			),
		);
	}

	public function render( $s ) {
		$items  = (array) $s['items'];
		$groups = array();
		foreach ( $items as $it ) {
			$groups[ $it['group'] ][] = $it;
		}
		?>
		<section class="container pb-16">
			<div class="grid gap-10 lg:grid-cols-12">
				<aside class="lg:col-span-4 xl:col-span-3">
					<nav class="rounded-[28px] border border-line bg-white p-5 lg:sticky lg:top-28" aria-label="<?php echo esc_attr( $s['toc_title'] ); ?>">
						<h2 class="mb-4 text-lg"><?php echo esc_html( $s['toc_title'] ); ?></h2>
						<?php foreach ( $groups as $g => $list ) : ?>
							<div class="mb-4 last:mb-0">
								<div class="mb-1.5 text-[12px] font-bold text-brand-500"><?php echo esc_html( $g ); ?></div>
								<ul>
									<?php foreach ( $list as $it ) : ?>
										<li><a href="#<?php echo esc_attr( $it['anchor'] ); ?>" class="block rounded-xl px-3 py-2 text-[14px] font-medium text-ink/80 transition hover:bg-brand-100 hover:text-brand-800"><?php echo esc_html( $it['short'] ? $it['short'] : $it['title'] ); ?></a></li>
									<?php endforeach; ?>
								</ul>
							</div>
						<?php endforeach; ?>
					</nav>
				</aside>
				<div class="space-y-6 lg:col-span-8 xl:col-span-9">
					<?php foreach ( $items as $i => $it ) : ?>
						<article id="<?php echo esc_attr( $it['anchor'] ); ?>" class="rounded-[32px] border border-line bg-white p-6 sm:p-8" data-reveal>
							<div class="flex items-center gap-3">
								<span class="grid h-10 w-10 place-items-center rounded-full bg-lime font-extrabold text-brand-900"><?php echo esc_html( sharjban_fa_digits( $i + 1 ) ); ?></span>
								<div><div class="text-[12px] font-semibold text-brand-500"><?php echo esc_html( $it['group'] ); ?></div><h2 class="text-xl sm:text-2xl"><?php echo esc_html( $it['title'] ); ?></h2></div>
							</div>
							<div class="mt-5"><?php echo sharjban_rich( $it['text'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
							<?php if ( $it['tip'] ) : ?>
								<div class="mb-5 flex gap-3 rounded-3xl bg-brand-100 p-5 text-[14px] leading-8 text-brand-800"><?php echo sharjban_icon( 'Lightbulb', 'mt-1 h-5 w-5 shrink-0' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><p><strong>نکته: </strong><?php echo esc_html( $it['tip'] ); ?></p></div>
							<?php endif; ?>
							<?php $videos = sharjban_lines( $it['videos'] ); ?>
							<?php if ( $videos ) : ?>
								<div class="grid gap-4 <?php echo count( $videos ) > 1 ? 'sm:grid-cols-2 xl:grid-cols-3' : ''; ?>">
									<?php foreach ( $videos as $v ) : ?>
										<?php $parts = array_map( 'trim', explode( '|', $v, 2 ) ); ?>
										<figure class="group overflow-hidden rounded-3xl border border-line bg-white">
											<a href="<?php echo esc_url( isset( $parts[1] ) ? $parts[1] : '#' ); ?>" class="relative block"<?php echo isset( $parts[1] ) ? ' target="_blank" rel="noopener"' : ''; ?>>
												<?php echo sharjban_img( $it['image'], 'aspect-video w-full', $parts[0] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
												<span class="absolute inset-0 grid place-items-center bg-brand-900/35 transition group-hover:bg-brand-900/45"><span class="grid h-16 w-16 place-items-center rounded-full bg-lime text-brand-900 shadow-float transition group-hover:scale-110"><?php echo sharjban_icon( 'PlayCircle', 'h-8 w-8' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span></span>
												<span class="absolute bottom-3 end-3 rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-brand-800">ویدیوی آموزشی</span>
											</a>
											<figcaption class="px-4 py-3 text-[14px] font-semibold text-brand-800"><?php echo esc_html( $parts[0] ); ?></figcaption>
										</figure>
									<?php endforeach; ?>
								</div>
							<?php elseif ( ! empty( $it['image']['url'] ) ) : ?>
								<?php echo sharjban_img( $it['image'], 'aspect-[16/7] w-full rounded-3xl', $it['title'] ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
							<?php endif; ?>
						</article>
					<?php endforeach; ?>
				</div>
			</div>
		</section>
		<?php
	}
}
