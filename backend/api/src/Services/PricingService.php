<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Db;
use App\Core\HttpException;
use App\Core\Settings;
use App\Core\Util;

/**
 * Single source of truth for prices. The client never sends prices —
 * only product/option ids and quantities. Everything is recalculated here.
 */
final class PricingService
{
    public const MAX_QTY = 50;
    public const MAX_LINES = 40;

    /**
     * @param array $input {items: [...], order_type, lat, lng, promo_code, use_bonus, phone}
     * @param array|null $user authenticated user row (locked when $forUpdate)
     */
    public static function quote(array $input, ?array $user, bool $forUpdate = false): array
    {
        $items = self::normalizeItems($input['items'] ?? null);
        $orderType = ($input['order_type'] ?? 'delivery') === 'pickup' ? 'pickup' : 'delivery';

        if ($orderType === 'delivery' && !Settings::bool('delivery_enabled')) {
            throw HttpException::unprocessable('Hozircha yetkazib berish mavjud emas', [], 'delivery_disabled');
        }
        if ($orderType === 'pickup' && !Settings::bool('pickup_enabled')) {
            throw HttpException::unprocessable('Olib ketish hozircha mavjud emas', [], 'pickup_disabled');
        }

        // ---- products & options
        $productIds = array_values(array_unique(array_column($items, 'product_id')));
        $in = implode(',', array_fill(0, count($productIds), '?'));
        $products = [];
        foreach (Db::all("SELECT id, name, slug, price, image, is_available, is_active FROM products WHERE id IN ($in)", $productIds) as $p) {
            $products[(int)$p['id']] = $p;
        }
        $options = [];
        foreach (Db::all("SELECT id, product_id, type, name, price, is_default FROM product_options WHERE product_id IN ($in) ORDER BY sort_order, id", $productIds) as $o) {
            $options[(int)$o['product_id']][(int)$o['id']] = $o;
        }

        $lines = [];
        $subtotal = 0;
        $warnings = [];
        foreach ($items as $idx => $it) {
            $p = $products[$it['product_id']] ?? null;
            if (!$p || !$p['is_active']) {
                throw HttpException::unprocessable('Savatchadagi mahsulot topilmadi yoki menyudan olib tashlangan', ["items.$idx" => 'not_found'], 'product_unavailable');
            }
            if (!$p['is_available']) {
                throw HttpException::unprocessable("\"{$p['name']}\" hozircha mavjud emas", ["items.$idx" => 'unavailable'], 'product_unavailable');
            }
            $opts = $options[$it['product_id']] ?? [];
            $byType = ['size' => [], 'extra' => [], 'sauce' => []];
            foreach ($opts as $o) {
                $byType[$o['type']][(int)$o['id']] = $o;
            }

            $chosen = [];
            $unit = (int)$p['price'];

            // size: exactly one if product has sizes
            if ($byType['size']) {
                $size = null;
                if ($it['size_id'] !== null) {
                    $size = $byType['size'][$it['size_id']] ?? null;
                    if (!$size) {
                        throw HttpException::unprocessable('Noto\'g\'ri o\'lcham tanlangan', ["items.$idx.size_id" => 'invalid']);
                    }
                } else {
                    foreach ($byType['size'] as $s) {
                        if ($s['is_default']) { $size = $s; break; }
                    }
                    $size ??= reset($byType['size']);
                }
                $unit += (int)$size['price'];
                $chosen['size'] = ['id' => (int)$size['id'], 'name' => $size['name'], 'price' => (int)$size['price']];
            }

            // sauce: at most one
            if ($it['sauce_id'] !== null) {
                $sauce = $byType['sauce'][$it['sauce_id']] ?? null;
                if (!$sauce) {
                    throw HttpException::unprocessable('Noto\'g\'ri sous tanlangan', ["items.$idx.sauce_id" => 'invalid']);
                }
                $unit += (int)$sauce['price'];
                $chosen['sauce'] = ['id' => (int)$sauce['id'], 'name' => $sauce['name'], 'price' => (int)$sauce['price']];
            }

            // extras: unique ids belonging to this product
            $chosen['extras'] = [];
            foreach ($it['extra_ids'] as $eid) {
                $e = $byType['extra'][$eid] ?? null;
                if (!$e) {
                    throw HttpException::unprocessable('Noto\'g\'ri qo\'shimcha tanlangan', ["items.$idx.extra_ids" => 'invalid']);
                }
                $unit += (int)$e['price'];
                $chosen['extras'][] = ['id' => (int)$e['id'], 'name' => $e['name'], 'price' => (int)$e['price']];
            }

            $unit = max(0, $unit);
            $lineTotal = $unit * $it['quantity'];
            $subtotal += $lineTotal;
            $lines[] = [
                'product_id' => (int)$p['id'],
                'name' => $p['name'],
                'slug' => $p['slug'],
                'image' => $p['image'],
                'quantity' => $it['quantity'],
                'unit_price' => $unit,
                'line_total' => $lineTotal,
                'options' => $chosen,
                'size_id' => $chosen['size']['id'] ?? null,
                'sauce_id' => $chosen['sauce']['id'] ?? null,
                'extra_ids' => array_column($chosen['extras'], 'id'),
            ];
        }

        // ---- promo code
        $discount = 0;
        $promo = null;
        $freeDeliveryByPromo = false;
        $promoError = null;
        $code = strtoupper(trim((string)($input['promo_code'] ?? '')));
        if ($code !== '') {
            try {
                $promo = self::validatePromo($code, $subtotal, $user, $input['phone'] ?? null, $forUpdate);
                if ($promo['type'] === 'percent') {
                    $discount = intdiv($subtotal * min(100, (int)$promo['value']), 100);
                    if ($promo['max_discount'] !== null) {
                        $discount = min($discount, (int)$promo['max_discount']);
                    }
                } elseif ($promo['type'] === 'fixed') {
                    $discount = min($subtotal, (int)$promo['value']);
                } else {
                    $freeDeliveryByPromo = true;
                }
            } catch (HttpException $e) {
                $promo = null;
                $promoError = $e->getMessage();
            }
        }
        $afterDiscount = $subtotal - $discount;

        // ---- delivery
        $deliveryFee = 0;
        $distance = null;
        $lat = isset($input['lat']) && is_numeric($input['lat']) ? (float)$input['lat'] : null;
        $lng = isset($input['lng']) && is_numeric($input['lng']) ? (float)$input['lng'] : null;
        $city = isset($input['city']) && is_string($input['city']) ? $input['city'] : null;
        if ($orderType === 'pickup') {
            // the branch the customer picked, otherwise the nearest / first one in their city
            $branch = (isset($input['branch_id']) && is_numeric($input['branch_id']) ? Branches::find((int)$input['branch_id']) : null)
                ?? Branches::nearest($lat, $lng, $city);
        } else {
            $branch = Branches::nearest($lat, $lng, $city);
        }
        if ($orderType === 'delivery') {
            $deliveryFee = Settings::int('delivery_base_fee');
            if ($lat !== null && $lng !== null) {
                if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
                    throw HttpException::unprocessable('Koordinatalar noto\'g\'ri');
                }
                $distance = round(Util::distanceKm($branch['lat'], $branch['lng'], $lat, $lng), 2);
                $maxKm = Settings::float('delivery_max_km');
                if ($maxKm > 0 && $distance > $maxKm) {
                    throw HttpException::unprocessable(
                        sprintf('Kechirasiz, manzil yetkazib berish hududidan tashqarida (%.1f km, maksimal %s km)', $distance, rtrim(rtrim(number_format($maxKm, 1, '.', ''), '0'), '.')),
                        [],
                        'out_of_zone'
                    );
                }
                $freeRadius = Settings::float('delivery_free_radius_km');
                if ($distance > $freeRadius) {
                    $deliveryFee += (int)ceil($distance - $freeRadius) * Settings::int('delivery_per_km');
                }
            }
            $freeFrom = Settings::int('free_delivery_from');
            if ($freeDeliveryByPromo || ($freeFrom > 0 && $afterDiscount >= $freeFrom)) {
                $deliveryFee = 0;
            }
        }

        // ---- bonuses (registered users only)
        $bonusUsed = 0;
        $bonusAvailable = 0;
        if ($user) {
            $balance = (int)$user['bonus_balance'];
            $maxSpend = intdiv($afterDiscount * Settings::int('bonus_max_spend_percent'), 100);
            $bonusAvailable = min($balance, $maxSpend);
            if (!empty($input['use_bonus'])) {
                $bonusUsed = $bonusAvailable;
            }
        }

        $total = $afterDiscount - $bonusUsed + $deliveryFee;
        $bonusEarned = $user ? intdiv(($afterDiscount - $bonusUsed) * Settings::int('bonus_percent'), 100) : 0;

        $minOrder = Settings::int('min_order_amount');
        if ($minOrder > 0 && $subtotal < $minOrder) {
            $warnings[] = ['code' => 'min_order', 'message' => 'Minimal buyurtma summasi ' . number_format($minOrder, 0, '', ' ') . ' so\'m'];
        }

        return [
            'items' => $lines,
            'order_type' => $orderType,
            'subtotal' => $subtotal,
            'discount' => $discount,
            'promo' => $promo ? ['id' => (int)$promo['id'], 'code' => $promo['code'], 'type' => $promo['type'], 'description' => $promo['description']] : null,
            'promo_error' => $promoError,
            'delivery_fee' => $deliveryFee,
            'distance_km' => $distance,
            'branch' => Branches::present($branch),
            'bonus_available' => $bonusAvailable,
            'bonus_used' => $bonusUsed,
            'bonus_earned' => $bonusEarned,
            'total' => $total,
            'min_order_amount' => $minOrder,
            'free_delivery_from' => Settings::int('free_delivery_from'),
            'warnings' => $warnings,
            'can_order' => !$warnings,
        ];
    }

    private static function normalizeItems(mixed $items): array
    {
        if (!is_array($items) || !$items) {
            throw HttpException::unprocessable('Savatcha bo\'sh', ['items' => 'required'], 'empty_cart');
        }
        if (count($items) > self::MAX_LINES) {
            throw HttpException::unprocessable('Savatchada juda ko\'p mahsulot');
        }
        $out = [];
        foreach (array_values($items) as $i => $it) {
            if (!is_array($it)) {
                throw HttpException::unprocessable('Savatcha ma\'lumoti noto\'g\'ri', ["items.$i" => 'invalid']);
            }
            $pid = filter_var($it['product_id'] ?? null, FILTER_VALIDATE_INT);
            $qty = filter_var($it['quantity'] ?? null, FILTER_VALIDATE_INT);
            if (!$pid || $pid < 1 || !$qty || $qty < 1 || $qty > self::MAX_QTY) {
                throw HttpException::unprocessable('Mahsulot yoki miqdor noto\'g\'ri (1–' . self::MAX_QTY . ')', ["items.$i" => 'invalid']);
            }
            $toId = static function ($v): ?int {
                if ($v === null || $v === '') return null;
                $n = filter_var($v, FILTER_VALIDATE_INT);
                if ($n === false || $n < 1) {
                    throw HttpException::unprocessable('Variant noto\'g\'ri');
                }
                return $n;
            };
            $extraIds = [];
            if (isset($it['extra_ids'])) {
                if (!is_array($it['extra_ids']) || count($it['extra_ids']) > 15) {
                    throw HttpException::unprocessable('Qo\'shimchalar noto\'g\'ri');
                }
                $extraIds = array_values(array_unique(array_map($toId, $it['extra_ids'])));
            }
            $out[] = [
                'product_id' => $pid,
                'quantity' => $qty,
                'size_id' => $toId($it['size_id'] ?? null),
                'sauce_id' => $toId($it['sauce_id'] ?? null),
                'extra_ids' => $extraIds,
            ];
        }
        return $out;
    }

    public static function validatePromo(string $code, int $subtotal, ?array $user, ?string $phone, bool $forUpdate = false): array
    {
        $promo = Db::one('SELECT * FROM promo_codes WHERE code = ?' . ($forUpdate ? ' FOR UPDATE' : ''), [$code]);
        $now = date('Y-m-d H:i:s');
        if (!$promo || !$promo['is_active']) {
            throw HttpException::unprocessable('Promo-kod topilmadi', [], 'promo_invalid');
        }
        if (($promo['starts_at'] && $promo['starts_at'] > $now) || ($promo['ends_at'] && $promo['ends_at'] < $now)) {
            throw HttpException::unprocessable('Promo-kod muddati tugagan', [], 'promo_expired');
        }
        if ($promo['usage_limit'] !== null && (int)$promo['used_count'] >= (int)$promo['usage_limit']) {
            throw HttpException::unprocessable('Promo-kod limiti tugagan', [], 'promo_limit');
        }
        if ($subtotal < (int)$promo['min_order']) {
            throw HttpException::unprocessable('Promo-kod ' . number_format((int)$promo['min_order'], 0, '', ' ') . ' so\'mdan ortiq buyurtmalar uchun', [], 'promo_min');
        }
        if ($promo['per_user_limit'] !== null) {
            $used = 0;
            if ($user) {
                $used = (int)Db::value("SELECT COUNT(*) FROM orders WHERE promo_code_id = ? AND user_id = ? AND status <> 'cancelled'", [$promo['id'], $user['id']]);
            } elseif ($phone) {
                $used = (int)Db::value("SELECT COUNT(*) FROM orders WHERE promo_code_id = ? AND customer_phone = ? AND status <> 'cancelled'", [$promo['id'], $phone]);
            }
            if ($used >= (int)$promo['per_user_limit']) {
                throw HttpException::unprocessable('Siz bu promo-koddan allaqachon foydalangansiz', [], 'promo_used');
            }
        }
        return $promo;
    }
}
