<?php
declare(strict_types=1);

namespace App\Core;

final class Util
{
    public static function slugify(string $text): string
    {
        $map = ['ʻ' => '', 'ʼ' => '', "'" => '', '‘' => '', '’' => '', '`' => ''];
        $text = strtr($text, $map);
        $tr = function_exists('transliterator_transliterate')
            ? transliterator_transliterate('Any-Latin; Latin-ASCII; Lower()', $text)
            : strtolower($text);
        $slug = trim((string)preg_replace('/[^a-z0-9]+/', '-', (string)$tr), '-');
        return $slug !== '' ? substr($slug, 0, 150) : 'item-' . bin2hex(random_bytes(3));
    }

    public static function uniqueSlug(string $table, string $base, ?int $exceptId = null): string
    {
        $slug = $base;
        $i = 2;
        while (Db::value(
            "SELECT id FROM `$table` WHERE slug = ? AND id <> ?",
            [$slug, $exceptId ?? 0]
        )) {
            $slug = $base . '-' . $i++;
        }
        return $slug;
    }

    public static function orderCode(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
        } while (Db::value('SELECT id FROM orders WHERE code = ?', [$code]));
        return $code;
    }

    /** Great-circle distance in km */
    public static function distanceKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $r = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
        return $r * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }

    public static function page(Request $req, int $defaultPer = 20, int $maxPer = 100): array
    {
        $page = max(1, (int)$req->query('page', 1));
        $per = min($maxPer, max(1, (int)$req->query('per_page', $defaultPer)));
        return [$page, $per, ($page - 1) * $per];
    }

    public static function likeEscape(string $s): string
    {
        return '%' . addcslashes($s, '%_\\') . '%';
    }

    public static function castProduct(array $p): array
    {
        foreach (['id', 'category_id', 'price', 'old_price', 'calories', 'rating_count', 'sold_count', 'sort_order'] as $k) {
            if (array_key_exists($k, $p) && $p[$k] !== null) $p[$k] = (int)$p[$k];
        }
        foreach (['is_popular', 'is_new', 'is_available', 'is_active'] as $k) {
            if (array_key_exists($k, $p)) $p[$k] = (bool)$p[$k];
        }
        if (array_key_exists('rating', $p)) $p['rating'] = (float)$p['rating'];
        if (array_key_exists('ingredients', $p)) {
            $p['ingredients'] = $p['ingredients'] ? (json_decode($p['ingredients'], true) ?: []) : [];
        }
        return $p;
    }
}
