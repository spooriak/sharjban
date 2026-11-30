<?php
if (!defined('ABSPATH')) {
    exit;
}

/** Event log table (no secrets or tokens are ever written to it). */
class WPB_Logger
{
    public static function table()
    {
        global $wpdb;
        return $wpdb->prefix . 'wpb_event_log';
    }

    public static function install()
    {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        $charset = $wpdb->get_charset_collate();
        $sql = 'CREATE TABLE ' . self::table() . " (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            event_id VARCHAR(100) NOT NULL,
            event_type VARCHAR(60) NOT NULL,
            wp_user_id BIGINT UNSIGNED NULL,
            status VARCHAR(20) NOT NULL,
            http_code INT NULL,
            attempts INT NOT NULL DEFAULT 0,
            message VARCHAR(255) NULL,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY event_id (event_id)
        ) $charset;";
        dbDelta($sql);
    }

    public static function upsert($event_id, $type, $wp_user_id, $status, $http_code, $attempts, $message)
    {
        global $wpdb;
        $now = current_time('mysql', true);
        $existing = $wpdb->get_var($wpdb->prepare('SELECT id FROM ' . self::table() . ' WHERE event_id = %s', $event_id));
        $data = array('status' => $status, 'http_code' => $http_code, 'attempts' => $attempts, 'message' => substr((string) $message, 0, 250), 'updated_at' => $now);
        if ($existing) {
            $wpdb->update(self::table(), $data, array('id' => $existing));
        } else {
            $wpdb->insert(self::table(), array_merge($data, array('event_id' => $event_id, 'event_type' => $type, 'wp_user_id' => $wp_user_id, 'created_at' => $now)));
        }
    }

    public static function render_table()
    {
        global $wpdb;
        $rows = $wpdb->get_results('SELECT * FROM ' . self::table() . ' ORDER BY id DESC LIMIT 30');
        echo '<table class="widefat striped"><thead><tr><th>Event</th><th>Type</th><th>WP user</th><th>Status</th><th>HTTP</th><th>Attempts</th><th>Message</th><th>Updated (UTC)</th></tr></thead><tbody>';
        foreach ((array) $rows as $r) {
            printf('<tr><td><code>%s</code></td><td>%s</td><td>%d</td><td>%s</td><td>%s</td><td>%d</td><td>%s</td><td>%s</td></tr>',
                esc_html($r->event_id), esc_html($r->event_type), (int) $r->wp_user_id, esc_html($r->status), esc_html((string) $r->http_code), (int) $r->attempts, esc_html((string) $r->message), esc_html($r->updated_at));
        }
        echo '</tbody></table>';
    }
}
