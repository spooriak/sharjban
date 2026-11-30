<?php
if (!defined('ABSPATH')) {
    exit;
}

/** HMAC-SHA256 signatures shared with the application: "v1=" . hex(hmac(secret, "{timestamp}.{payload}")). */
class WPB_Signer
{
    const MAX_SKEW = 300;

    public static function sign($secret, $timestamp, $payload)
    {
        return 'v1=' . hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
    }

    public static function headers($secret, $payload)
    {
        $ts = (string) time();
        return array(
            'Content-Type'    => 'application/json',
            'X-WPB-Timestamp' => $ts,
            'X-WPB-Signature' => self::sign($secret, $ts, $payload),
        );
    }

    public static function verify($secret, $timestamp, $signature, $payload)
    {
        if (strlen((string) $secret) < 16 || !$timestamp || !$signature || !ctype_digit((string) $timestamp)) {
            return false;
        }
        if (abs(time() - (int) $timestamp) > self::MAX_SKEW) {
            return false;
        }
        return hash_equals(self::sign($secret, $timestamp, $payload), (string) $signature);
    }
}
