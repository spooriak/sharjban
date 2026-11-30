<?php
if (!defined('ABSPATH')) {
    exit;
}

/** Sends signed webhooks to the application with retry (exponential backoff via WP-Cron). */
class WPB_Dispatcher
{
    const MAX_ATTEMPTS = 8;

    public static function dispatch($type, array $data)
    {
        $event = array(
            'id'          => 'wpb_' . wp_generate_uuid4(),
            'type'        => $type,
            'occurred_at' => gmdate('Y-m-d\TH:i:s\Z'),
            'data'        => $data,
        );
        self::send($event, 0);
    }

    private static function send(array $event, $attempts)
    {
        $url = WPB_Settings::app_url();
        $secret = (string) WPB_Settings::get('webhook_secret');
        $wp_user = isset($event['data']['wp_user_id']) ? (int) $event['data']['wp_user_id'] : 0;
        if (!$url || strlen($secret) < 16) {
            WPB_Logger::upsert($event['id'], $event['type'], $wp_user, 'not_configured', null, $attempts, 'APP URL or webhook secret missing');
            return;
        }
        $body = wp_json_encode($event);
        $res = wp_remote_post($url . '/api/integrations/wordpress/webhook', array(
            'timeout'   => 10,
            'headers'   => WPB_Signer::headers($secret, $body),
            'body'      => $body,
            'sslverify' => true,
        ));
        $attempts++;
        $code = is_wp_error($res) ? 0 : (int) wp_remote_retrieve_response_code($res);
        if ($code >= 200 && $code < 300) {
            WPB_Logger::upsert($event['id'], $event['type'], $wp_user, 'delivered', $code, $attempts, '');
            return;
        }
        $msg = is_wp_error($res) ? $res->get_error_message() : 'HTTP ' . $code;
        // 4xx (except 429) are permanent: the payload or signature is wrong; retrying will not help.
        $permanent = $code >= 400 && $code < 500 && $code !== 429;
        if ($permanent || $attempts >= self::MAX_ATTEMPTS) {
            WPB_Logger::upsert($event['id'], $event['type'], $wp_user, 'failed', $code, $attempts, $msg);
            return;
        }
        WPB_Logger::upsert($event['id'], $event['type'], $wp_user, 'retrying', $code, $attempts, $msg);
        $queue = get_option(WPB_QUEUE_OPTION, array());
        $queue[$event['id']] = array('event' => $event, 'attempts' => $attempts, 'next' => time() + (int) min(3600, 60 * pow(2, $attempts)));
        update_option(WPB_QUEUE_OPTION, $queue, false);
    }

    public static function process_queue()
    {
        $queue = get_option(WPB_QUEUE_OPTION, array());
        if (!$queue) {
            return;
        }
        update_option(WPB_QUEUE_OPTION, array(), false);
        foreach ($queue as $id => $item) {
            if ($item['next'] > time()) {
                $q = get_option(WPB_QUEUE_OPTION, array());
                $q[$id] = $item;
                update_option(WPB_QUEUE_OPTION, $q, false);
                continue;
            }
            // Same event id on retry => idempotent on the application side.
            self::send($item['event'], (int) $item['attempts']);
        }
    }
}
