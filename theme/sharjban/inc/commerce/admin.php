<?php
/**
 * پنل «شارژبان» در پیشخوان وردپرس.
 *
 * @package Sharjban
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	static function () {
		add_menu_page( 'شارژبان', 'شارژبان', 'manage_options', 'sharjban', 'sharjban_admin_dashboard', 'dashicons-building', 3 );
		add_submenu_page( 'sharjban', 'داشبورد شارژبان', 'داشبورد', 'manage_options', 'sharjban', 'sharjban_admin_dashboard' );
		add_submenu_page( 'sharjban', 'مشتریان', 'مشتریان', 'list_users', 'users.php?role=sharjban_customer' );
		add_submenu_page( 'sharjban', 'تنظیمات شارژبان', 'تنظیمات', 'manage_options', 'sharjban-settings', 'sharjban_admin_settings' );
		add_submenu_page( 'sharjban', 'صفحات سایت', 'صفحات سایت', 'manage_options', 'sharjban-setup', 'sharjban_setup_page' );
	},
	9
);

// استایل سبک برای صفحات پنل
add_action(
	'admin_head',
	static function () {
		$screen = get_current_screen();
		if ( ! $screen || false === strpos( $screen->id, 'sharjban' ) ) {
			return;
		}
		echo '<style>
		.sb-wrap{max-width:1200px}.sb-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;margin:16px 0}
		.sb-card{background:#fff;border:1px solid #dfe7e3;border-radius:14px;padding:16px}.sb-card b{display:block;font-size:24px;color:#163b35;margin-top:6px}
		.sb-card.dark{background:#163b35;color:#fff;border-color:#163b35}.sb-card.dark b{color:#d8f36a}
		.sb-grid{display:grid;grid-template-columns:2fr 1fr;gap:16px}@media(max-width:960px){.sb-grid{grid-template-columns:1fr}}
		.sb-box{background:#fff;border:1px solid #dfe7e3;border-radius:14px;padding:16px 18px}.sb-box h2{margin-top:0}
		.sb-check li{display:flex;gap:8px;align-items:flex-start;margin:0 0 10px}.sb-ok{color:#1f7a3a}.sb-no{color:#b45309}
		.sb-badge{display:inline-block;border-radius:99px;padding:2px 10px;font-size:12px;background:#ddede7;color:#163b35}.sb-badge.pending{background:#fef3c7;color:#92400e}.sb-badge.failed{background:#fee2e2;color:#991b1b}
		.sb-tabs{margin:16px 0}.sb-plan{background:#fff;border:1px solid #dfe7e3;border-radius:14px;padding:14px;margin-bottom:12px}
		.sb-help{background:#f0f6f3;border-radius:12px;padding:12px 14px;line-height:2}.sb-help code{direction:ltr;display:inline-block}
		</style>';
	}
);

/**
 * مقدار متا با نام کوتاه.
 */
function sharjban_meta( $id, $key ) {
	return get_post_meta( $id, '_' . $key, true );
}

/**
 * داشبورد.
 */
function sharjban_admin_dashboard() {
	global $wpdb;
	$now       = time();
	$active    = (int) $wpdb->get_var( $wpdb->prepare( "SELECT COUNT(*) FROM {$wpdb->postmeta} pm JOIN {$wpdb->posts} p ON p.ID=pm.post_id WHERE p.post_type='sharjban_sub' AND pm.meta_key='_ends_at' AND CAST(pm.meta_value AS UNSIGNED) > %d", $now ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	$revenue   = (int) $wpdb->get_var( $wpdb->prepare( "SELECT SUM(CAST(t.meta_value AS UNSIGNED)) FROM {$wpdb->postmeta} t JOIN {$wpdb->postmeta} s ON s.post_id=t.post_id AND s.meta_key='_status' AND s.meta_value='paid' JOIN {$wpdb->postmeta} d ON d.post_id=t.post_id AND d.meta_key='_paid_at' AND CAST(d.meta_value AS UNSIGNED) > %d WHERE t.meta_key='_total'", $now - 30 * DAY_IN_SECONDS ) ); // phpcs:ignore WordPress.DB.DirectDatabaseQuery
	$customers = count( get_users( array( 'role' => 'sharjban_customer', 'fields' => 'ID' ) ) );
	$leads     = wp_count_posts( 'sharjban_lead' );
	$test      = sharjban_test_mode();
	?>
	<div class="wrap sb-wrap">
		<h1>داشبورد شارژبان</h1>
		<?php if ( $test ) : ?>
			<div class="notice notice-warning inline"><p><strong>حالت آزمایشی فعال است.</strong> پرداخت‌ها با درگاه آزمایشی انجام می‌شوند و کد ورود روی صفحه نمایش داده می‌شود. پیش از راه‌اندازی، از <a href="<?php echo esc_url( admin_url( 'admin.php?page=sharjban-settings' ) ); ?>">تنظیمات</a> درگاه و پیامک را تنظیم و حالت آزمایشی را خاموش کنید.</p></div>
		<?php endif; ?>
		<div class="sb-cards">
			<div class="sb-card dark">اشتراک‌های فعال<b><?php echo esc_html( sharjban_fa_digits( $active ) ); ?></b></div>
			<div class="sb-card">فروش ۳۰ روز اخیر<b><?php echo esc_html( sharjban_toman( $revenue ) ); ?></b></div>
			<div class="sb-card">مشتریان<b><?php echo esc_html( sharjban_fa_digits( $customers ) ); ?></b></div>
			<div class="sb-card">درخواست‌های مشاوره<b><?php echo esc_html( sharjban_fa_digits( isset( $leads->publish ) ? $leads->publish : 0 ) ); ?></b></div>
		</div>
		<div class="sb-grid">
			<div class="sb-box">
				<h2>آخرین سفارش‌ها</h2>
				<table class="widefat striped">
					<thead><tr><th>سفارش</th><th>مشتری</th><th>پلن</th><th>مبلغ</th><th>وضعیت</th><th>تاریخ</th></tr></thead>
					<tbody>
					<?php
					$orders = get_posts( array( 'post_type' => 'sharjban_order', 'numberposts' => 8 ) );
					if ( ! $orders ) {
						echo '<tr><td colspan="6">هنوز سفارشی ثبت نشده است.</td></tr>';
					}
					foreach ( $orders as $o ) {
						$d = sharjban_order_data( $o->ID );
						echo '<tr><td><a href="' . esc_url( get_edit_post_link( $o->ID ) ) . '">#' . esc_html( sharjban_fa_digits( $o->ID ) ) . '</a></td><td>' . esc_html( sharjban_meta( $o->ID, 'customer' ) . ' ' . sharjban_meta( $o->ID, 'mobile' ) ) . '</td><td>' . esc_html( $d['plan_name'] ) . '</td><td>' . esc_html( sharjban_toman( $d['total'] ) ) . '</td><td><span class="sb-badge ' . esc_attr( $d['status'] ) . '">' . esc_html( $d['status_fa'] ) . '</span></td><td>' . esc_html( $d['date'] ) . '</td></tr>';
					}
					?>
					</tbody>
				</table>
				<p><a class="button" href="<?php echo esc_url( admin_url( 'edit.php?post_type=sharjban_order' ) ); ?>">همه سفارش‌ها</a> <a class="button" href="<?php echo esc_url( admin_url( 'edit.php?post_type=sharjban_sub' ) ); ?>">همه اشتراک‌ها</a> <a class="button" href="<?php echo esc_url( admin_url( 'edit.php?post_type=sharjban_lead' ) ); ?>">درخواست‌های مشاوره</a></p>
			</div>
			<div class="sb-box">
				<h2>چک‌لیست راه‌اندازی</h2>
				<ul class="sb-check">
					<?php
					$checks = array(
						array( did_action( 'elementor/loaded' ), 'افزونه المنتور (برای ویرایش متن صفحات)', admin_url( 'plugin-install.php?s=elementor&tab=search&type=term' ), 'نصب المنتور' ),
						array( 'test' !== sharjban_setting( 'gateway' ) && ( sharjban_setting( 'zarinpal_merchant' ) || sharjban_setting( 'zibal_merchant' ) ), 'درگاه پرداخت', admin_url( 'admin.php?page=sharjban-settings&tab=payment' ), 'تنظیم' ),
						array( 'none' !== sharjban_setting( 'sms_provider' ) && sharjban_setting( 'sms_api_key' ) && sharjban_setting( 'sms_tpl_otp' ), 'پنل پیامک و الگوی کد ورود', admin_url( 'admin.php?page=sharjban-settings&tab=sms' ), 'تنظیم' ),
						array( 'yes' === sharjban_setting( 'smtp_enabled' ), 'ارسال ایمیل با SMTP (پیشنهادی)', admin_url( 'admin.php?page=sharjban-settings&tab=email' ), 'تنظیم' ),
						array( sharjban_opt( 'phone' ) !== sharjban_option_defaults()['phone'], 'اطلاعات تماس و شبکه‌های اجتماعی', admin_url( 'customize.php?autofocus[panel]=sharjban' ), 'ویرایش' ),
						array( ! $test, 'خاموش کردن حالت آزمایشی', admin_url( 'admin.php?page=sharjban-settings' ), 'تنظیم' ),
					);
					foreach ( $checks as $c ) {
						echo '<li><span class="' . ( $c[0] ? 'sb-ok' : 'sb-no' ) . '">' . ( $c[0] ? '✔' : '●' ) . '</span><span>' . esc_html( $c[1] ) . ( $c[0] ? '' : ' — <a href="' . esc_url( $c[2] ) . '">' . esc_html( $c[3] ) . '</a>' ) . '</span></li>';
					}
					?>
				</ul>
				<h2>دسترسی سریع</h2>
				<p>
					<a class="button button-primary" href="<?php echo esc_url( admin_url( 'admin.php?page=sharjban-setup' ) ); ?>">ویرایش صفحات سایت</a>
					<a class="button" href="<?php echo esc_url( admin_url( 'admin.php?page=sharjban-settings&tab=plans' ) ); ?>">پلن‌ها و قیمت‌ها</a>
					<a class="button" href="<?php echo esc_url( admin_url( 'customize.php?autofocus[panel]=sharjban' ) ); ?>">اطلاعات تماس</a>
					<a class="button" href="<?php echo esc_url( home_url( '/' ) ); ?>" target="_blank">مشاهده سایت</a>
				</p>
			</div>
		</div>
	</div>
	<?php
}

/**
 * ذخیره تنظیمات.
 */
function sharjban_admin_save_settings( $tab ) {
	$p    = wp_unslash( $_POST ); // phpcs:ignore WordPress.Security.NonceVerification
	$text = static fn( $k ) => isset( $p[ $k ] ) ? sanitize_text_field( $p[ $k ] ) : '';
	$num  = static fn( $k ) => isset( $p[ $k ] ) ? (float) sharjban_en_digits( $p[ $k ] ) : 0;
	$chk  = static fn( $k ) => ! empty( $p[ $k ] ) ? 'yes' : '';
	$v    = array();
	switch ( $tab ) {
		case 'general':
			$v = array( 'test_mode' => $chk( 'test_mode' ), 'vat' => $num( 'vat' ), 'min_units' => max( 1, (int) $num( 'min_units' ) ), 'max_units' => max( 1, (int) $num( 'max_units' ) ), 'discount_6' => $num( 'discount_6' ), 'discount_12' => $num( 'discount_12' ), 'app_url' => esc_url_raw( $text( 'app_url' ) ), 'admin_mobile' => sharjban_normalize_mobile( $text( 'admin_mobile' ) ) );
			if ( ! empty( $p['regenerate_key'] ) ) {
				$v['api_key'] = wp_generate_password( 32, false );
			}
			break;
		case 'plans':
			$plans = array();
			foreach ( (array) ( isset( $p['plans'] ) ? $p['plans'] : array() ) as $row ) {
				if ( empty( $row['name'] ) ) {
					continue;
				}
				$plans[] = array(
					'key'      => sanitize_key( $row['key'] ? $row['key'] : 'plan' . count( $plans ) ),
					'name'     => sanitize_text_field( $row['name'] ),
					'tag'      => sanitize_text_field( $row['tag'] ),
					'rate'     => (float) sharjban_en_digits( $row['rate'] ),
					'featured' => ! empty( $row['featured'] ) ? 'yes' : '',
					'includes' => sanitize_text_field( $row['includes'] ),
					'features' => sanitize_textarea_field( $row['features'] ),
				);
			}
			$v = array( 'plans' => $plans );
			break;
		case 'payment':
			$v = array( 'gateway' => array_key_exists( $text( 'gateway' ), sharjban_gateways() ) ? $text( 'gateway' ) : 'test', 'zarinpal_merchant' => $text( 'zarinpal_merchant' ), 'zarinpal_sandbox' => $chk( 'zarinpal_sandbox' ), 'zibal_merchant' => $text( 'zibal_merchant' ) );
			break;
		case 'sms':
			$v = array( 'sms_provider' => array_key_exists( $text( 'sms_provider' ), sharjban_sms_providers() ) ? $text( 'sms_provider' ) : 'none', 'sms_api_key' => $text( 'sms_api_key' ), 'sms_sender' => $text( 'sms_sender' ), 'sms_tpl_otp' => $text( 'sms_tpl_otp' ), 'sms_tpl_paid' => $text( 'sms_tpl_paid' ), 'sms_tpl_reminder' => $text( 'sms_tpl_reminder' ) );
			break;
		case 'email':
			$v = array( 'mail_from_name' => $text( 'mail_from_name' ), 'mail_from' => sanitize_email( $text( 'mail_from' ) ), 'notify_email' => sanitize_email( $text( 'notify_email' ) ), 'smtp_enabled' => $chk( 'smtp_enabled' ), 'smtp_host' => $text( 'smtp_host' ), 'smtp_port' => (int) $num( 'smtp_port' ), 'smtp_secure' => in_array( $text( 'smtp_secure' ), array( 'tls', 'ssl', 'none' ), true ) ? $text( 'smtp_secure' ) : 'tls', 'smtp_user' => $text( 'smtp_user' ) );
			if ( '' !== $text( 'smtp_pass' ) ) {
				$v['smtp_pass'] = isset( $p['smtp_pass'] ) ? $p['smtp_pass'] : '';
			}
			break;
	}
	sharjban_update_settings( $v );
}

/**
 * یک ردیف فرم.
 */
function sharjban_admin_row( $label, $field, $help = '' ) {
	echo '<tr><th scope="row">' . esc_html( $label ) . '</th><td>' . $field . ( $help ? '<p class="description">' . wp_kses_post( $help ) . '</p>' : '' ) . '</td></tr>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
}

/**
 * فیلد متنی.
 */
function sharjban_admin_input( $name, $type = 'text', $class = 'regular-text', $dir = '' ) {
	$value = sharjban_setting( $name );
	return '<input type="' . esc_attr( $type ) . '" name="' . esc_attr( $name ) . '" value="' . esc_attr( 'password' === $type ? '' : $value ) . '" class="' . esc_attr( $class ) . '"' . ( $dir ? ' dir="' . esc_attr( $dir ) . '"' : '' ) . ( 'password' === $type && $value ? ' placeholder="•••••••• (ذخیره شده)"' : '' ) . '>';
}

/**
 * چک‌باکس.
 */
function sharjban_admin_check( $name, $label ) {
	return '<label><input type="checkbox" name="' . esc_attr( $name ) . '" value="1" ' . checked( 'yes', sharjban_setting( $name ), false ) . '> ' . esc_html( $label ) . '</label>';
}

/**
 * فهرست کشویی.
 */
function sharjban_admin_select( $name, $options ) {
	$out = '<select name="' . esc_attr( $name ) . '">';
	foreach ( $options as $k => $l ) {
		$out .= '<option value="' . esc_attr( $k ) . '" ' . selected( (string) sharjban_setting( $name ), (string) $k, false ) . '>' . esc_html( $l ) . '</option>';
	}
	return $out . '</select>';
}

/**
 * صفحه تنظیمات (تب‌دار).
 */
function sharjban_admin_settings() {
	$tabs = array( 'general' => 'عمومی', 'plans' => 'پلن‌ها و قیمت‌ها', 'payment' => 'درگاه پرداخت', 'sms' => 'پیامک', 'email' => 'ایمیل' );
	$tab  = isset( $_GET['tab'] ) && isset( $tabs[ $_GET['tab'] ] ) ? sanitize_key( $_GET['tab'] ) : 'general'; // phpcs:ignore WordPress.Security.NonceVerification

	if ( isset( $_POST['sharjban_save'] ) && check_admin_referer( 'sharjban_settings_' . $tab ) ) {
		sharjban_admin_save_settings( $tab );
		echo '<div class="notice notice-success is-dismissible"><p>تنظیمات ذخیره شد.</p></div>';
	}
	if ( isset( $_POST['sharjban_test_sms'] ) && check_admin_referer( 'sharjban_settings_sms' ) ) {
		$to = sharjban_normalize_mobile( sanitize_text_field( wp_unslash( $_POST['test_mobile'] ?? '' ) ) );
		$ok = $to && sharjban_send_sms( $to, 'otp', array( 'code' => '12345' ) );
		echo '<div class="notice ' . ( $ok ? 'notice-success' : 'notice-error' ) . ' is-dismissible"><p>' . ( $ok ? 'پیامک آزمایشی ارسال شد.' : 'ارسال ناموفق بود؛ گزارش پایین صفحه را ببینید.' ) . '</p></div>';
	}
	if ( isset( $_POST['sharjban_test_mail'] ) && check_admin_referer( 'sharjban_settings_email' ) ) {
		$ok = sharjban_mail( sharjban_admin_email(), 'ایمیل آزمایشی شارژبان', 'ارسال ایمیل درست کار می‌کند', array( 'این یک ایمیل آزمایشی از پنل شارژبان است.' ) );
		echo '<div class="notice ' . ( $ok ? 'notice-success' : 'notice-error' ) . ' is-dismissible"><p>' . ( $ok ? 'ایمیل آزمایشی به ' . esc_html( sharjban_admin_email() ) . ' ارسال شد.' : 'ارسال ایمیل ناموفق بود؛ تنظیمات SMTP را بررسی کنید.' ) . '</p></div>';
	}
	?>
	<div class="wrap sb-wrap">
		<h1>تنظیمات شارژبان</h1>
		<nav class="nav-tab-wrapper sb-tabs">
			<?php foreach ( $tabs as $k => $l ) : ?>
				<a href="<?php echo esc_url( admin_url( 'admin.php?page=sharjban-settings&tab=' . $k ) ); ?>" class="nav-tab <?php echo $k === $tab ? 'nav-tab-active' : ''; ?>"><?php echo esc_html( $l ); ?></a>
			<?php endforeach; ?>
		</nav>
		<form method="post">
			<?php wp_nonce_field( 'sharjban_settings_' . $tab ); ?>
			<?php
			switch ( $tab ) {
				case 'general':
					echo '<table class="form-table">';
					sharjban_admin_row( 'حالت آزمایشی', sharjban_admin_check( 'test_mode', 'فعال' ), 'در این حالت پرداخت‌ها با «درگاه آزمایشی» انجام می‌شوند و کد ورود روی صفحه نمایش داده می‌شود تا بتوانید کل مسیر خرید را بدون درگاه و پنل پیامک امتحان کنید. <strong>پیش از راه‌اندازی واقعی حتماً خاموش کنید.</strong>' );
					sharjban_admin_row( 'مالیات بر ارزش افزوده (٪)', sharjban_admin_input( 'vat', 'number', 'small-text' ) );
					sharjban_admin_row( 'تخفیف اشتراک ۶ ماهه (٪)', sharjban_admin_input( 'discount_6', 'number', 'small-text' ) );
					sharjban_admin_row( 'تخفیف اشتراک ۱۲ ماهه (٪)', sharjban_admin_input( 'discount_12', 'number', 'small-text' ) );
					sharjban_admin_row( 'حداقل / حداکثر تعداد واحد', sharjban_admin_input( 'min_units', 'number', 'small-text' ) . ' تا ' . sharjban_admin_input( 'max_units', 'number', 'small-text' ) );
					sharjban_admin_row( 'آدرس وب‌اپلیکیشن شارژبان', sharjban_admin_input( 'app_url', 'url', 'regular-text', 'ltr' ), 'دکمه «ورود به پنل ساختمان» در حساب کاربری مشتری به این آدرس می‌رود.' );
					sharjban_admin_row( 'کلید API اپلیکیشن', '<code dir="ltr">' . esc_html( sharjban_setting( 'api_key' ) ) . '</code> <label><input type="checkbox" name="regenerate_key" value="1"> ساخت کلید جدید</label>', 'سامانه اصلی می‌تواند وضعیت اشتراک هر شماره را از <code dir="ltr">' . esc_html( rest_url( 'sharjban/v1/app/subscription?mobile=09xxxxxxxxx' ) ) . '</code> با هدر <code dir="ltr">X-Sharjban-Key</code> بخواند.' );
					echo '</table>';
					break;

				case 'plans':
					echo '<p class="sb-help">پلن‌ها و قیمت‌های این صفحه در همه جای سایت (صفحه اصلی، صفحه اشتراک و مرحله پرداخت) استفاده می‌شوند. قیمت «هر واحد در ماه» به تومان است؛ قیمت ۰ یعنی پلن رایگان (بدون پرداخت). مبلغ نهایی = قیمت × تعداد واحد × تعداد ماه − تخفیف دوره + مالیات.</p>';
					$plans   = array_values( (array) sharjban_setting( 'plans' ) );
					$plans[] = array( 'key' => '', 'name' => '', 'tag' => '', 'rate' => '', 'featured' => '', 'includes' => '', 'features' => '' );
					foreach ( $plans as $i => $pl ) {
						$n = 'plans[' . $i . ']';
						echo '<div class="sb-plan"><strong>' . ( $pl['name'] ? esc_html( $pl['name'] ) : 'افزودن پلن جدید' ) . '</strong><table class="form-table">';
						sharjban_admin_row( 'نام پلن', '<input name="' . esc_attr( $n ) . '[name]" value="' . esc_attr( $pl['name'] ) . '" class="regular-text"> <input name="' . esc_attr( $n ) . '[key]" value="' . esc_attr( $pl['key'] ) . '" class="small-text" dir="ltr" placeholder="key">', 'برای حذف پلن، نام آن را خالی کنید. «key» شناسه لاتین پلن است.' );
						sharjban_admin_row( 'برچسب', '<input name="' . esc_attr( $n ) . '[tag]" value="' . esc_attr( $pl['tag'] ) . '" class="regular-text"> <label><input type="checkbox" name="' . esc_attr( $n ) . '[featured]" value="1" ' . checked( ! empty( $pl['featured'] ), true, false ) . '> پلن ویژه (تیره)</label>' );
						sharjban_admin_row( 'قیمت هر واحد در ماه (تومان)', '<input type="number" name="' . esc_attr( $n ) . '[rate]" value="' . esc_attr( $pl['rate'] ) . '" class="regular-text">' );
						sharjban_admin_row( 'متن «همه امکانات…»', '<input name="' . esc_attr( $n ) . '[includes]" value="' . esc_attr( $pl['includes'] ) . '" class="regular-text">' );
						sharjban_admin_row( 'امکانات (هر خط یکی)', '<textarea name="' . esc_attr( $n ) . '[features]" rows="6" class="large-text">' . esc_textarea( $pl['features'] ) . '</textarea>' );
						echo '</table></div>';
					}
					break;

				case 'payment':
					echo '<table class="form-table">';
					sharjban_admin_row( 'درگاه فعال', sharjban_admin_select( 'gateway', sharjban_gateways() ), sharjban_test_mode() ? '<strong>حالت آزمایشی روشن است؛</strong> تا زمانی که از تب «عمومی» خاموش نشود، همیشه درگاه آزمایشی استفاده می‌شود.' : '' );
					sharjban_admin_row( 'مرچنت‌کد زرین‌پال', sharjban_admin_input( 'zarinpal_merchant', 'text', 'regular-text', 'ltr' ), 'از پنل زرین‌پال (zarinpal.com) ← درگاه پرداخت ← کد ۳۶ رقمی مرچنت.' );
					sharjban_admin_row( 'سندباکس زرین‌پال', sharjban_admin_check( 'zarinpal_sandbox', 'استفاده از محیط تست زرین‌پال' ) );
					sharjban_admin_row( 'مرچنت زیبال', sharjban_admin_input( 'zibal_merchant', 'text', 'regular-text', 'ltr' ), 'از پنل زیبال (zibal.ir). برای تست می‌توانید مقدار <code>zibal</code> را وارد کنید.' );
					echo '</table><p class="sb-help">آدرس بازگشت از درگاه خودکار ساخته می‌شود و نیازی به ثبت در پنل درگاه ندارد. اگر درگاه دامنه سایت را می‌خواهد، دامنه <code dir="ltr">' . esc_html( wp_parse_url( home_url(), PHP_URL_HOST ) ) . '</code> را ثبت کنید.</p>';
					break;

				case 'sms':
					echo '<p class="sb-help">در پنل پیامک خود سه «الگو/پترن» بسازید و شناسه هر کدام را اینجا وارد کنید:<br>۱) <b>کد ورود</b> با متغیر <code>code</code> — مثلاً: «کد ورود شما به شارژبان: %code%»<br>۲) <b>پرداخت موفق</b> با متغیرهای <code>name</code>، <code>plan</code>، <code>expire</code><br>۳) <b>یادآوری تمدید</b> با متغیرهای <code>name</code>، <code>expire</code><br>در کاوه‌نگار متغیرها به ترتیب token، token10 و token20 هستند؛ در SMS.ir نام متغیرها با حروف بزرگ (CODE، NAME، PLAN، EXPIRE) است.</p><table class="form-table">';
					sharjban_admin_row( 'پنل پیامک', sharjban_admin_select( 'sms_provider', sharjban_sms_providers() ) );
					sharjban_admin_row( 'کلید API', sharjban_admin_input( 'sms_api_key', 'text', 'regular-text', 'ltr' ) );
					sharjban_admin_row( 'شماره فرستنده', sharjban_admin_input( 'sms_sender', 'text', 'regular-text', 'ltr' ), 'فقط برای IPPanel لازم است.' );
					sharjban_admin_row( 'شناسه الگوی کد ورود', sharjban_admin_input( 'sms_tpl_otp', 'text', 'regular-text', 'ltr' ) );
					sharjban_admin_row( 'شناسه الگوی پرداخت موفق', sharjban_admin_input( 'sms_tpl_paid', 'text', 'regular-text', 'ltr' ) );
					sharjban_admin_row( 'شناسه الگوی یادآوری تمدید', sharjban_admin_input( 'sms_tpl_reminder', 'text', 'regular-text', 'ltr' ), 'هفت روز پیش از پایان اشتراک ارسال می‌شود.' );
					sharjban_admin_row( 'ارسال آزمایشی', '<input name="test_mobile" class="regular-text" dir="ltr" placeholder="09xxxxxxxxx"> <button class="button" name="sharjban_test_sms" value="1">ارسال کد آزمایشی ۱۲۳۴۵</button>', 'پس از ذخیره تنظیمات امتحان کنید.' );
					echo '</table>';
					break;

				case 'email':
					echo '<table class="form-table">';
					sharjban_admin_row( 'نام فرستنده', sharjban_admin_input( 'mail_from_name' ) );
					sharjban_admin_row( 'ایمیل فرستنده', sharjban_admin_input( 'mail_from', 'email', 'regular-text', 'ltr' ), 'بهتر است ایمیلی روی دامنه خود سایت باشد (مثلاً info@دامنه).' );
					sharjban_admin_row( 'ایمیل دریافت اطلاع‌رسانی‌ها', sharjban_admin_input( 'notify_email', 'email', 'regular-text', 'ltr' ), 'خرید جدید و درخواست مشاوره به این ایمیل اطلاع داده می‌شود. خالی = ایمیل مدیر سایت.' );
					sharjban_admin_row( 'SMTP', sharjban_admin_check( 'smtp_enabled', 'ارسال ایمیل از طریق SMTP' ), 'ایمیل‌های هاست اشتراکی گاهی به پوشه اسپم می‌روند؛ با SMTP ایمیل دامنه این مشکل برطرف می‌شود.' );
					sharjban_admin_row( 'سرور SMTP', sharjban_admin_input( 'smtp_host', 'text', 'regular-text', 'ltr' ) . ' پورت ' . sharjban_admin_input( 'smtp_port', 'number', 'small-text' ) . ' ' . sharjban_admin_select( 'smtp_secure', array( 'tls' => 'TLS', 'ssl' => 'SSL', 'none' => 'بدون رمزنگاری' ) ) );
					sharjban_admin_row( 'نام کاربری SMTP', sharjban_admin_input( 'smtp_user', 'text', 'regular-text', 'ltr' ) );
					sharjban_admin_row( 'رمز SMTP', sharjban_admin_input( 'smtp_pass', 'password', 'regular-text', 'ltr' ) );
					sharjban_admin_row( 'ایمیل آزمایشی', '<button class="button" name="sharjban_test_mail" value="1">ارسال ایمیل آزمایشی</button>' );
					echo '</table>';
					break;
			}
			?>
			<p><button type="submit" name="sharjban_save" value="1" class="button button-primary">ذخیره تنظیمات</button></p>
		</form>
		<?php if ( 'sms' === $tab ) : ?>
			<h2>آخرین پیامک‌ها</h2>
			<table class="widefat striped"><thead><tr><th>زمان</th><th>گیرنده</th><th>نوع</th><th>نتیجه</th><th>توضیح</th></tr></thead><tbody>
			<?php
			$log = get_option( 'sharjban_sms_log', array() );
			if ( ! $log ) {
				echo '<tr><td colspan="5">هنوز پیامکی ثبت نشده است.</td></tr>';
			}
			$types = array( 'otp' => 'کد ورود', 'paid' => 'پرداخت موفق', 'reminder' => 'یادآوری تمدید' );
			foreach ( $log as $l ) {
				echo '<tr><td>' . esc_html( sharjban_jdate( $l['time'] ) . ' ' . sharjban_fa_digits( wp_date( 'H:i', $l['time'] ) ) ) . '</td><td dir="ltr">' . esc_html( $l['mobile'] ) . '</td><td>' . esc_html( isset( $types[ $l['template'] ] ) ? $types[ $l['template'] ] : $l['template'] ) . '</td><td>' . ( $l['ok'] ? '✔ ارسال شد' : '✖ ارسال نشد' ) . '</td><td>' . esc_html( $l['note'] ) . '</td></tr>';
			}
			?>
			</tbody></table>
		<?php endif; ?>
	</div>
	<?php
}

// ستون‌های فهرست سفارش‌ها
add_filter(
	'manage_sharjban_order_posts_columns',
	static fn( $c ) => array( 'cb' => $c['cb'], 'title' => 'سفارش', 'sb_customer' => 'مشتری', 'sb_plan' => 'پلن', 'sb_total' => 'مبلغ', 'sb_status' => 'وضعیت', 'sb_ref' => 'کد پیگیری', 'date' => 'تاریخ' )
);
add_action(
	'manage_sharjban_order_posts_custom_column',
	static function ( $col, $id ) {
		$d = sharjban_order_data( $id );
		switch ( $col ) {
			case 'sb_customer':
				echo esc_html( sharjban_meta( $id, 'customer' ) ) . '<br><span dir="ltr">' . esc_html( sharjban_meta( $id, 'mobile' ) ) . '</span>';
				break;
			case 'sb_plan':
				echo esc_html( $d['plan_name'] . ' · ' . sharjban_fa_digits( $d['units'] ) . ' واحد · ' . sharjban_fa_digits( $d['months'] ) . ' ماه' );
				break;
			case 'sb_total':
				echo esc_html( sharjban_toman( $d['total'] ) );
				break;
			case 'sb_status':
				echo '<span class="sb-badge ' . esc_attr( $d['status'] ) . '">' . esc_html( $d['status_fa'] ) . '</span>';
				break;
			case 'sb_ref':
				echo '<span dir="ltr">' . esc_html( $d['ref'] ) . '</span>';
				break;
		}
	},
	10,
	2
);

// ستون‌های فهرست اشتراک‌ها
add_filter(
	'manage_sharjban_sub_posts_columns',
	static fn( $c ) => array( 'cb' => $c['cb'], 'title' => 'ساختمان', 'sb_customer' => 'مشتری', 'sb_plan' => 'پلن', 'sb_ends' => 'اعتبار تا', 'sb_status' => 'وضعیت' )
);
add_action(
	'manage_sharjban_sub_posts_custom_column',
	static function ( $col, $id ) {
		$d = sharjban_sub_data( $id );
		switch ( $col ) {
			case 'sb_customer':
				echo esc_html( sharjban_meta( $id, 'customer' ) ) . '<br><span dir="ltr">' . esc_html( sharjban_meta( $id, 'mobile' ) ) . '</span>';
				break;
			case 'sb_plan':
				echo esc_html( $d['plan_name'] . ' · ' . sharjban_fa_digits( $d['units'] ) . ' واحد' );
				break;
			case 'sb_ends':
				echo esc_html( $d['ends'] ) . ( $d['active'] ? '<br><small>' . esc_html( sharjban_fa_digits( $d['days_left'] ) ) . ' روز مانده</small>' : '' );
				break;
			case 'sb_status':
				echo '<span class="sb-badge ' . ( $d['active'] ? '' : 'failed' ) . '">' . esc_html( $d['status_fa'] ) . '</span>';
				break;
		}
	},
	10,
	2
);

// جزئیات سفارش و اشتراک در صفحه ویرایش
add_action(
	'add_meta_boxes',
	static function () {
		add_meta_box(
			'sharjban_order_box',
			'جزئیات سفارش',
			static function ( $post ) {
				$d    = sharjban_order_data( $post->ID );
				$rows = array( 'وضعیت' => $d['status_fa'], 'مشتری' => sharjban_meta( $post->ID, 'customer' ), 'موبایل' => sharjban_meta( $post->ID, 'mobile' ), 'ساختمان' => $d['building'], 'شهر' => sharjban_meta( $post->ID, 'city' ), 'پلن' => $d['plan_name'], 'تعداد واحد' => sharjban_fa_digits( $d['units'] ), 'مدت' => sharjban_fa_digits( $d['months'] ) . ' ماه', 'جمع' => sharjban_toman( $d['subtotal'] + $d['discount'] ), 'تخفیف' => sharjban_toman( $d['discount'] ), 'مالیات' => sharjban_toman( $d['vat'] ), 'مبلغ نهایی' => sharjban_toman( $d['total'] ), 'درگاه' => isset( sharjban_gateways()[ $d['gateway'] ] ) ? sharjban_gateways()[ $d['gateway'] ] : $d['gateway'], 'کد پیگیری' => $d['ref'], 'کارت' => $d['card'], 'تاریخ ثبت' => $d['date'], 'تاریخ پرداخت' => $d['paid_at'], 'توضیح' => sharjban_meta( $post->ID, 'note' ) );
				echo '<table class="widefat striped"><tbody>';
				foreach ( $rows as $k => $v ) {
					if ( '' !== (string) $v ) {
						echo '<tr><th style="width:180px">' . esc_html( $k ) . '</th><td>' . esc_html( $v ) . '</td></tr>';
					}
				}
				echo '</tbody></table>';
			},
			'sharjban_order',
			'normal',
			'high'
		);
		add_meta_box(
			'sharjban_sub_box',
			'جزئیات اشتراک',
			static function ( $post ) {
				$d = sharjban_sub_data( $post->ID );
				echo '<table class="widefat striped"><tbody>';
				foreach ( array( 'مشتری' => sharjban_meta( $post->ID, 'customer' ), 'موبایل' => sharjban_meta( $post->ID, 'mobile' ), 'ساختمان' => $d['building'], 'پلن' => $d['plan_name'], 'تعداد واحد' => sharjban_fa_digits( $d['units'] ), 'شروع' => $d['starts'], 'اعتبار تا' => $d['ends'], 'وضعیت' => $d['status_fa'] ) as $k => $v ) {
					echo '<tr><th style="width:180px">' . esc_html( $k ) . '</th><td>' . esc_html( $v ) . '</td></tr>';
				}
				echo '</tbody></table>';
				wp_nonce_field( 'sharjban_sub_extend', 'sharjban_sub_nonce' );
				echo '<p><label>افزودن به اعتبار (روز): <input type="number" name="sharjban_extend_days" class="small-text"></label> <span class="description">برای کم کردن عدد منفی وارد کنید؛ سپس «به‌روزرسانی» را بزنید.</span></p>';
			},
			'sharjban_sub',
			'normal',
			'high'
		);
	}
);
add_action(
	'save_post_sharjban_sub',
	static function ( $post_id ) {
		if ( ! isset( $_POST['sharjban_sub_nonce'] ) || ! wp_verify_nonce( sanitize_key( $_POST['sharjban_sub_nonce'] ), 'sharjban_sub_extend' ) || ! current_user_can( 'edit_post', $post_id ) ) {
			return;
		}
		$days = isset( $_POST['sharjban_extend_days'] ) ? (int) $_POST['sharjban_extend_days'] : 0;
		if ( $days ) {
			$ends = max( time(), (int) get_post_meta( $post_id, '_ends_at', true ) );
			update_post_meta( $post_id, '_ends_at', $ends + $days * DAY_IN_SECONDS );
		}
	}
);

// پیام سراسری حالت آزمایشی
add_action(
	'admin_notices',
	static function () {
		$screen = get_current_screen();
		if ( ! current_user_can( 'manage_options' ) || ! sharjban_test_mode() || ( $screen && 'toplevel_page_sharjban' === $screen->id ) ) {
			return;
		}
		echo '<div class="notice notice-warning"><p><strong>شارژبان در حالت آزمایشی است:</strong> خرید اشتراک با درگاه آزمایشی انجام می‌شود. <a href="' . esc_url( admin_url( 'admin.php?page=sharjban' ) ) . '">چک‌لیست راه‌اندازی</a></p></div>';
	}
);
