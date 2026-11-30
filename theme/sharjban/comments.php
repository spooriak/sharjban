<?php
/**
 * دیدگاه‌ها.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

if ( post_password_required() ) {
	return;
}
?>
<section id="comments" class="mt-12">
	<?php if ( have_comments() ) : ?>
		<h2 class="text-2xl">
			<?php
			/* translators: %s: comment count */
			printf( esc_html__( '%s دیدگاه', 'sharjban' ), esc_html( sharjban_fa_digits( get_comments_number() ) ) );
			?>
		</h2>
		<ol class="mt-6 space-y-4 [&_.children]:mt-4 [&_.children]:space-y-4 [&_.children]:border-s-2 [&_.children]:border-brand-100 [&_.children]:ps-4">
			<?php
			wp_list_comments(
				array(
					'style'       => 'ol',
					'avatar_size' => 44,
					'callback'    => 'sharjban_comment',
				)
			);
			?>
		</ol>
		<?php the_comments_navigation(); ?>
	<?php endif; ?>

	<?php if ( ! comments_open() && get_comments_number() ) : ?>
		<p class="mt-6 text-muted"><?php esc_html_e( 'امکان ثبت دیدگاه برای این نوشته بسته شده است.', 'sharjban' ); ?></p>
	<?php endif; ?>

	<?php
	comment_form(
		array(
			'class_container'      => 'mt-10 rounded-[28px] border border-line bg-white p-6 sm:p-8',
			'title_reply'          => __( 'دیدگاه خود را بنویسید', 'sharjban' ),
			'title_reply_before'   => '<h2 id="reply-title" class="text-xl">',
			'title_reply_after'    => '</h2>',
			'class_form'           => 'mt-5 grid gap-4 sm:grid-cols-2 [&_.comment-notes]:text-[13px] [&_.comment-notes]:text-muted [&_.comment-notes]:sm:col-span-2',
			'comment_field'        => '<p class="sm:col-span-2"><label class="label" for="comment">' . esc_html__( 'دیدگاه', 'sharjban' ) . '</label><textarea id="comment" name="comment" rows="5" required class="field"></textarea></p>',
			'fields'               => array(
				'author' => '<p><label class="label" for="author">' . esc_html__( 'نام', 'sharjban' ) . '</label><input id="author" name="author" type="text" required class="field" autocomplete="name"></p>',
				'email'   => '<p><label class="label" for="email">' . esc_html__( 'ایمیل (منتشر نمی‌شود)', 'sharjban' ) . '</label><input id="email" name="email" type="email" required class="field" dir="ltr" autocomplete="email"></p>',
				'cookies' => '<p class="flex items-center gap-2 text-[13px] text-muted sm:col-span-2"><input id="wp-comment-cookies-consent" name="wp-comment-cookies-consent" type="checkbox" value="yes" class="h-4 w-4 accent-brand-800"><label for="wp-comment-cookies-consent">' . esc_html__( 'نام و ایمیل من برای دیدگاه‌های بعدی در این مرورگر ذخیره شود.', 'sharjban' ) . '</label></p>',
			),
			'class_submit'         => 'btn-dark',
			'submit_field'         => '<p class="sm:col-span-2">%1$s %2$s</p>',
			'label_submit'         => __( 'ارسال دیدگاه', 'sharjban' ),
			'logged_in_as'         => '',
			'comment_notes_before' => '<p class="comment-notes">' . esc_html__( 'نشانی ایمیل شما منتشر نخواهد شد. بخش‌های موردنیاز علامت‌گذاری شده‌اند *', 'sharjban' ) . '</p>',
			'cancel_reply_link'    => __( 'لغو پاسخ', 'sharjban' ),
		)
	);
	?>
</section>
