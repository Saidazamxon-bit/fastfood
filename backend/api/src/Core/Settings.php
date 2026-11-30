<?php
declare(strict_types=1);

namespace App\Core;

final class Settings
{
    private static ?array $cache = null;

    public const DEFAULTS = [
        'restaurant_name' => 'FastFood',
        'restaurant_phone' => '',
        'restaurant_address' => '',
        'restaurant_about' => '',
        'restaurant_lat' => '41.3111',
        'restaurant_lng' => '69.2797',
        'delivery_enabled' => '1',
        'pickup_enabled' => '1',
        'delivery_base_fee' => '10000',
        'delivery_free_radius_km' => '3',
        'delivery_per_km' => '2000',
        'delivery_max_km' => '20',
        'free_delivery_from' => '0',
        'min_order_amount' => '0',
        'delivery_time_min' => '30',
        'delivery_time_max' => '45',
        'bonus_percent' => '5',
        'bonus_max_spend_percent' => '30',
        'accepting_orders' => '1',
        'working_hours' => '{}',
        'telegram_admin_chats' => '',
        'telegram_notify_customers' => '1',
        'telegram_bot_username' => '',
    ];

    public const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

    public static function all(): array
    {
        if (self::$cache === null) {
            $rows = Db::all('SELECT `key`, `value` FROM settings');
            self::$cache = self::DEFAULTS;
            foreach ($rows as $r) {
                self::$cache[$r['key']] = $r['value'];
            }
        }
        return self::$cache;
    }

    public static function get(string $key): string
    {
        return (string)(self::all()[$key] ?? '');
    }

    public static function int(string $key): int
    {
        return (int)self::get($key);
    }

    public static function float(string $key): float
    {
        return (float)self::get($key);
    }

    public static function bool(string $key): bool
    {
        return self::get($key) === '1';
    }

    public static function set(array $values): void
    {
        foreach ($values as $k => $v) {
            Db::upsert('settings', ['key' => $k, 'value' => (string)$v], 'key', ['value']);
        }
        self::$cache = null;
    }

    public static function workingHours(): array
    {
        $wh = json_decode(self::get('working_hours'), true) ?: [];
        $out = [];
        foreach (self::DAYS as $d) {
            $out[$d] = [
                'open' => $wh[$d]['open'] ?? '10:00',
                'close' => $wh[$d]['close'] ?? '23:00',
                'closed' => (bool)($wh[$d]['closed'] ?? false),
            ];
        }
        return $out;
    }

    /**
     * Is the restaurant open at the given moment? Supports closing after midnight (e.g. 10:00–02:00).
     */
    public static function isOpen(?\DateTimeImmutable $now = null): bool
    {
        if (!self::bool('accepting_orders')) {
            return false;
        }
        $now ??= new \DateTimeImmutable();
        $wh = self::workingHours();
        $minutes = (int)$now->format('H') * 60 + (int)$now->format('i');
        $dayIdx = (int)$now->format('N') - 1;
        $today = $wh[self::DAYS[$dayIdx]];
        $yesterday = $wh[self::DAYS[($dayIdx + 6) % 7]];

        $toMin = static fn(string $t): int => (int)substr($t, 0, 2) * 60 + (int)substr($t, 3, 2);

        if (!$today['closed']) {
            $o = $toMin($today['open']);
            $c = $toMin($today['close']);
            if ($c > $o && $minutes >= $o && $minutes < $c) return true;
            if ($c <= $o && $minutes >= $o) return true;      // open past midnight, evening part
        }
        if (!$yesterday['closed']) {
            $o = $toMin($yesterday['open']);
            $c = $toMin($yesterday['close']);
            if ($c <= $o && $minutes < $c) return true;       // after-midnight part of yesterday's shift
        }
        return false;
    }

    public static function reset(): void
    {
        self::$cache = null;
    }
}
