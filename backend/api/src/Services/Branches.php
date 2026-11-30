<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Db;
use App\Core\Settings;
use App\Core\Util;

/**
 * Restaurant branches (filiallar). Delivery distance and fee are measured from the
 * nearest active branch; pickup orders are collected at the branch the customer chose.
 * When no branch exists the main restaurant from settings acts as the only one.
 */
final class Branches
{
    private static ?array $active = null;

    public static function reset(): void
    {
        self::$active = null;
    }

    /** @return array<int, array> */
    public static function active(): array
    {
        if (self::$active === null) {
            try {
                $rows = Db::all('SELECT * FROM branches WHERE is_active = 1 ORDER BY sort_order, id');
            } catch (\PDOException) {
                $rows = [];
            }
            self::$active = $rows ? array_map([self::class, 'cast'], $rows) : [self::fallback()];
        }
        return self::$active;
    }

    public static function all(): array
    {
        return array_map([self::class, 'cast'], Db::all('SELECT * FROM branches ORDER BY sort_order, id'));
    }

    public static function find(int $id): ?array
    {
        foreach (self::active() as $b) {
            if ($b['id'] === $id) {
                return $b;
            }
        }
        return null;
    }

    /** Nearest active branch to a point; without a point the first one. */
    public static function nearest(?float $lat, ?float $lng, ?string $city = null): array
    {
        $list = self::active();
        if ($lat === null || $lng === null) {
            if ($city !== null) {
                foreach ($list as $b) {
                    if ($b['city'] === $city) {
                        return $b;
                    }
                }
            }
            return $list[0];
        }
        $best = null;
        $bestD = INF;
        foreach ($list as $b) {
            $d = Util::distanceKm($b['lat'], $b['lng'], $lat, $lng);
            if ($d < $bestD) {
                $bestD = $d;
                $best = $b;
            }
        }
        return $best ?? $list[0];
    }

    public static function cast(array $b): array
    {
        return [
            'id' => (int)$b['id'],
            'name' => (string)$b['name'],
            'city' => (string)$b['city'],
            'address' => (string)$b['address'],
            'phone' => (string)($b['phone'] ?? ''),
            'lat' => (float)$b['lat'],
            'lng' => (float)$b['lng'],
            'is_active' => (int)($b['is_active'] ?? 1) === 1,
            'sort_order' => (int)($b['sort_order'] ?? 0),
        ];
    }

    /** Public shape used in /config and quotes */
    public static function present(array $b): array
    {
        return ['id' => $b['id'], 'name' => $b['name'], 'city' => $b['city'], 'address' => $b['address'], 'phone' => $b['phone'], 'lat' => $b['lat'], 'lng' => $b['lng']];
    }

    private static function fallback(): array
    {
        return [
            'id' => 0,
            'name' => Settings::get('restaurant_name'),
            'city' => 'tashkent',
            'address' => Settings::get('restaurant_address'),
            'phone' => Settings::get('restaurant_phone'),
            'lat' => Settings::float('restaurant_lat'),
            'lng' => Settings::float('restaurant_lng'),
            'is_active' => true,
            'sort_order' => 0,
        ];
    }
}
