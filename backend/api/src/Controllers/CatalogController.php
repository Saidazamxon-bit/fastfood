<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Settings;
use App\Core\Util;
use App\Payments\PaymentGateway;
use App\Services\PricingService;

final class CatalogController
{
    private const PRODUCT_LIST_COLS = 'p.id, p.category_id, c.slug AS category_slug, p.name, p.slug, p.short_description, p.price, p.old_price, p.image, p.weight, p.rating, p.rating_count, p.sold_count, p.is_popular, p.is_new, p.is_available,
        (SELECT COUNT(*) FROM product_options po WHERE po.product_id = p.id AND po.type IN (\'size\',\'extra\')) > 0 AS has_options';

    public function config(Request $req): array
    {
        $s = Settings::all();
        return [
            'restaurant' => [
                'name' => $s['restaurant_name'],
                'phone' => $s['restaurant_phone'],
                'address' => $s['restaurant_address'],
                'about' => $s['restaurant_about'],
                'lat' => (float)$s['restaurant_lat'],
                'lng' => (float)$s['restaurant_lng'],
            ],
            'delivery' => [
                'enabled' => $s['delivery_enabled'] === '1',
                'pickup_enabled' => $s['pickup_enabled'] === '1',
                'base_fee' => (int)$s['delivery_base_fee'],
                'free_radius_km' => (float)$s['delivery_free_radius_km'],
                'per_km' => (int)$s['delivery_per_km'],
                'max_km' => (float)$s['delivery_max_km'],
                'free_from' => (int)$s['free_delivery_from'],
                'min_order' => (int)$s['min_order_amount'],
                'time_min' => (int)$s['delivery_time_min'],
                'time_max' => (int)$s['delivery_time_max'],
            ],
            'bonus' => [
                'percent' => (int)$s['bonus_percent'],
                'max_spend_percent' => (int)$s['bonus_max_spend_percent'],
            ],
            'branches' => array_map([\App\Services\Branches::class, 'present'], \App\Services\Branches::active()),
            'telegram' => ['bot' => \App\Services\Telegram::botUsername() ?: null],
            'working_hours' => Settings::workingHours(),
            'is_open' => Settings::isOpen(),
            'accepting_orders' => $s['accepting_orders'] === '1',
            'payments' => [
                'cash' => true,
                'card_courier' => true,
                'click' => PaymentGateway::isAvailable('click'),
                'payme' => PaymentGateway::isAvailable('payme'),
            ],
            'server_time' => date('c'),
        ];
    }

    public function categories(Request $req): array
    {
        $rows = Db::all(
            'SELECT c.id, c.name, c.slug, c.icon, c.image,
                (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.is_active = 1) AS products_count,
                (SELECT p.image FROM products p WHERE p.category_id = c.id AND p.is_active = 1 AND p.image IS NOT NULL
                  ORDER BY p.is_popular DESC, p.sold_count DESC LIMIT 1) AS cover
             FROM categories c WHERE c.is_active = 1 ORDER BY c.sort_order, c.id'
        );
        return array_map(static fn($c) => ['id' => (int)$c['id'], 'products_count' => (int)$c['products_count']] + $c, $rows);
    }

    public function banners(Request $req): array
    {
        return Db::all(
            'SELECT id, title, subtitle, badge, image, link, bg_color FROM banners
             WHERE is_active = 1 AND (starts_at IS NULL OR starts_at <= NOW()) AND (ends_at IS NULL OR ends_at >= NOW())
             ORDER BY sort_order, id'
        );
    }

    public function products(Request $req): array
    {
        $where = ['p.is_active = 1', 'c.is_active = 1'];
        $params = [];
        if ($cat = $req->query('category')) {
            $where[] = 'c.slug = :cat';
            $params['cat'] = (string)$cat;
        }
        if ($q = $req->query('q')) {
            $where[] = '(p.name LIKE :q1 OR p.short_description LIKE :q2)';
            $params['q1'] = $params['q2'] = Util::likeEscape(mb_substr((string)$q, 0, 60));
        }
        if ($req->query('popular')) {
            $where[] = 'p.is_popular = 1';
        }
        if ($req->query('ids')) {
            $ids = array_values(array_filter(array_map('intval', explode(',', (string)$req->query('ids')))));
            if (!$ids) {
                return [];
            }
            $ids = array_slice($ids, 0, 100);
            $where[] = 'p.id IN (' . implode(',', $ids) . ')';
        }
        $order = match ($req->query('sort')) {
            'price_asc' => 'p.price ASC',
            'price_desc' => 'p.price DESC',
            'rating' => 'p.rating DESC, p.rating_count DESC',
            'bestsellers' => 'p.sold_count DESC',
            default => 'c.sort_order, p.sort_order, p.id',
        };
        $limit = min(200, max(1, (int)$req->query('limit', 200)));
        $rows = Db::all(
            'SELECT ' . self::PRODUCT_LIST_COLS . ' FROM products p JOIN categories c ON c.id = p.category_id
             WHERE ' . implode(' AND ', $where) . " ORDER BY $order LIMIT $limit",
            $params
        );
        return array_map(fn($r) => $this->castListItem($r), $rows);
    }

    private function castListItem(array $r): array
    {
        $r = Util::castProduct($r);
        $r['has_options'] = (bool)$r['has_options'];
        return $r;
    }

    public function product(Request $req): array
    {
        $key = $req->param('slug');
        $p = Db::one(
            'SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p JOIN categories c ON c.id = p.category_id
             WHERE (p.slug = ? OR p.id = ?) AND p.is_active = 1',
            [$key, ctype_digit($key) ? (int)$key : 0]
        );
        if (!$p) {
            throw HttpException::notFound('Mahsulot topilmadi');
        }
        $p = Util::castProduct($p);
        unset($p['is_active'], $p['created_at'], $p['updated_at']);
        $opts = Db::all('SELECT id, type, name, price, is_default FROM product_options WHERE product_id = ? ORDER BY sort_order, id', [$p['id']]);
        $p['options'] = ['size' => [], 'extra' => [], 'sauce' => []];
        foreach ($opts as $o) {
            $p['options'][$o['type']][] = ['id' => (int)$o['id'], 'name' => $o['name'], 'price' => (int)$o['price'], 'is_default' => (bool)$o['is_default']];
        }
        $p['related'] = array_map(fn($r) => $this->castListItem($r), Db::all(
            'SELECT ' . self::PRODUCT_LIST_COLS . ' FROM products p JOIN categories c ON c.id = p.category_id
             WHERE p.is_active = 1 AND p.id <> ? AND (p.category_id = ? OR p.is_popular = 1)
             ORDER BY (p.category_id = ?) DESC, p.sold_count DESC LIMIT 8',
            [$p['id'], $p['category_id'], $p['category_id']]
        ));
        $user = Auth::user($req);
        $p['is_favorite'] = $user ? (bool)Db::value('SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?', [$user['id'], $p['id']]) : false;
        return $p;
    }

    public function home(Request $req): array
    {
        $popular = Db::all(
            'SELECT ' . self::PRODUCT_LIST_COLS . ' FROM products p JOIN categories c ON c.id = p.category_id
             WHERE p.is_active = 1 AND c.is_active = 1 AND p.is_popular = 1 ORDER BY p.sort_order, p.rating DESC LIMIT 8'
        );
        $best = Db::all(
            'SELECT ' . self::PRODUCT_LIST_COLS . ' FROM products p JOIN categories c ON c.id = p.category_id
             WHERE p.is_active = 1 AND c.is_active = 1 ORDER BY p.sold_count DESC LIMIT 8'
        );
        $fresh = Db::all(
            'SELECT ' . self::PRODUCT_LIST_COLS . ', p.description FROM products p JOIN categories c ON c.id = p.category_id
             WHERE p.is_active = 1 AND c.is_active = 1 AND p.is_new = 1 ORDER BY p.sort_order, p.id LIMIT 6'
        );
        $deals = Db::all(
            'SELECT ' . self::PRODUCT_LIST_COLS . ' FROM products p JOIN categories c ON c.id = p.category_id
             WHERE p.is_active = 1 AND c.is_active = 1 AND p.old_price IS NOT NULL AND p.old_price > p.price ORDER BY p.sort_order LIMIT 6'
        );
        $stats = [
            'orders' => Db::value("SELECT COUNT(*) FROM orders WHERE status = 'delivered'"),
            'rating' => Db::value('SELECT ROUND(AVG(rating), 1) FROM products WHERE is_active = 1'),
        ];
        return [
            'banners' => $this->banners($req),
            'categories' => $this->categories($req),
            'popular' => array_map(fn($r) => $this->castListItem($r), $popular),
            'bestsellers' => array_map(fn($r) => $this->castListItem($r), $best),
            'deals' => array_map(fn($r) => $this->castListItem($r), $deals),
            'fresh' => array_map(fn($r) => $this->castListItem($r), $fresh),
            'stats' => [
                'delivered_orders' => (int)($stats['orders'] ?? 0),
                'avg_rating' => (float)($stats['rating'] ?? 0),
                'products' => (int)Db::value('SELECT COUNT(*) FROM products WHERE is_active = 1'),
            ],
        ];
    }

    public function quote(Request $req): array
    {
        $user = Auth::user($req);
        $in = $req->json();
        if (isset($in['phone'])) {
            $in['phone'] = \App\Core\Validator::normalizePhone((string)$in['phone']);
        }
        return PricingService::quote($in, $user ? Db::one('SELECT id, bonus_balance FROM users WHERE id = ?', [$user['id']]) : null);
    }
}
