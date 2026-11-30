<?php
/**
 * کارت نوشته (هم‌شکل PostCard در React).
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;
$sharjban_cat = sharjban_primary_category();
?>
<a href="<?php the_permalink(); ?>" class="group flex flex-col rounded-[28px] border border-line bg-white p-2.5 transition hover:-translate-y-1 hover:shadow-float" data-reveal>
	<div class="relative overflow-hidden rounded-[22px] bg-brand-100">
		<?php if ( has_post_thumbnail() ) : ?>
			<?php the_post_thumbnail( 'sharjban-card', array( 'class' => 'aspect-[16/10] w-full object-cover transition duration-500 group-hover:scale-105', 'alt' => '' ) ); ?>
		<?php else : ?>
			<div class="grid aspect-[16/10] w-full place-items-center text-brand-800/30"><?php echo sharjban_icon( 'FileText', 'h-12 w-12' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></div>
		<?php endif; ?>
		<?php if ( $sharjban_cat ) : ?>
			<span class="absolute end-3 top-3 rounded-full bg-white/90 px-3 py-1 text-[12px] font-semibold text-brand-800"><?php echo esc_html( $sharjban_cat->name ); ?></span>
		<?php endif; ?>
	</div>
	<div class="flex flex-1 flex-col p-4">
		<div class="flex items-center gap-1.5 text-[12px] text-muted"><?php echo sharjban_icon( 'Clock', 'h-3.5 w-3.5' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?><?php echo esc_html( sharjban_post_date() ); ?> · <?php echo esc_html( sharjban_reading_time() ); ?></div>
		<div class="mt-2 flex items-start justify-between gap-3">
			<h3 class="line-clamp-2 text-[18px] leading-8"><?php the_title(); ?></h3>
			<span class="grid !h-8 !w-8 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-900 transition-transform group-hover:-rotate-45"><?php echo sharjban_icon( 'ArrowUpLeft', 'h-4 w-4' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?></span>
		</div>
		<p class="mt-2 line-clamp-2 text-[14px] leading-7 text-muted"><?php echo esc_html( wp_strip_all_tags( get_the_excerpt() ) ); ?></p>
	</div>
</a>
