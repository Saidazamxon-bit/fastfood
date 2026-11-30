<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Db;
use App\Core\HttpException;
use App\Core\Settings;
use App\Core\Util;
use App\Core\Validator;
use App\Payments\PaymentGateway;

final class OrderService
{
    public const STATUSES = ['new', 'preparing', 'handed_to_courier', 'on_the_way', 'delivered', 'cancelled'];

    public const STATUS_LABELS = [
        'new' => 'Buyurtma qabul qilindi',
        'preparing' => 'Tayyorlanmoqda',
        'handed_to_courier' => 'Kuryerga berildi',
        'on_the_way' => 'Yo\'lda',
        'delivered' => 'Yetkazildi',
        'cancelled' => 'Bekor qilindi',
    ];

    /** Allowed forward transitions (admin). */
    public const TRANSITIONS = [
        'new' => ['preparing', 'cancelled'],
        'preparing' => ['handed_to_courier', 'on_the_way', 'delivered', 'cancelled'],
        'handed_to_courier' => ['on_the_way', 'delivered', 'cancelled'],
        'on_the_way' => ['delivered', 'cancelled'],
        'delivered' => [],
        'cancelled' => [],
    ];

    public static function create(array $input, ?array $authUser): array
    {
        if (!Settings::isOpen()) {
            throw HttpException::unprocessable('Restoran hozir yopiq. Ish vaqtida buyurtma bering.', [], 'closed');
        }

        $data = Validator::validate($input, [
            'customer_name' => 'required|string|min:2|max:100',
            'customer_phone' => 'required|phone',
            'order_type' => 'required|in:delivery,pickup',
            'payment_method' => 'required|in:cash,card_courier,click,payme',
            'address' => 'string|max:255',
            'address_details' => 'string|max:255',
            'comment' => 'string|max:500',
            'lat' => 'numeric',
            'lng' => 'numeric',
            'branch_id' => 'int',
            'city' => 'string|max:40',
            'tg_init_data' => 'string|max:4096',
        ]);
        // opened from the Telegram Mini App: status updates go to that chat
        $tgUser = !empty($data['tg_init_data']) ? Telegram::verifyInitData($data['tg_init_data']) : null;
        if ($data['order_type'] === 'delivery' && empty($data['address'])) {
            throw HttpException::unprocessable('Yetkazib berish manzilini kiriting', ['address' => 'Majburiy maydon']);
        }
        if (in_array($data['payment_method'], ['click', 'payme'], true) && !PaymentGateway::isAvailable($data['payment_method'])) {
            throw HttpException::unprocessable(
                ucfirst($data['payment_method']) . ' orqali to\'lov hozircha ulanmagan. Naqd yoki karta orqali kuryerga to\'lang.',
                ['payment_method' => 'unavailable'],
                'payment_unavailable'
            );
        }

        $order = Db::transaction(function () use ($input, $data, $authUser, $tgUser) {
            $user = null;
            if ($authUser) {
                // lock user row so concurrent orders cannot double-spend bonuses
                $user = Db::one('SELECT id, bonus_balance FROM users WHERE id = ? FOR UPDATE', [$authUser['id']]);
            }
            $quote = PricingService::quote([
                'items' => $input['items'] ?? null,
                'order_type' => $data['order_type'],
                'lat' => $data['order_type'] === 'delivery' ? ($data['lat'] ?? null) : null,
                'lng' => $data['order_type'] === 'delivery' ? ($data['lng'] ?? null) : null,
                'branch_id' => $data['branch_id'] ?? null,
                'city' => $data['city'] ?? null,
                'promo_code' => $input['promo_code'] ?? '',
                'use_bonus' => !empty($input['use_bonus']),
                'phone' => $data['customer_phone'],
            ], $user, true);

            if ($quote['promo_error']) {
                throw HttpException::unprocessable($quote['promo_error'], ['promo_code' => $quote['promo_error']], 'promo_invalid');
            }
            if (!$quote['can_order']) {
                throw HttpException::unprocessable($quote['warnings'][0]['message'], [], $quote['warnings'][0]['code']);
            }

            // Client may send the total it displayed: if prices changed meanwhile, tell the user.
            if (isset($input['expected_total']) && (int)$input['expected_total'] !== $quote['total']) {
                throw HttpException::unprocessable('Narxlar yangilandi. Iltimos, yangi summani tekshiring.', ['total' => $quote['total']], 'price_changed');
            }

            $isOnline = in_array($data['payment_method'], ['click', 'payme'], true);
            $orderId = Db::insert('orders', [
                'code' => Util::orderCode(),
                'access_token' => bin2hex(random_bytes(16)),
                'user_id' => $user ? (int)$user['id'] : null,
                'customer_name' => $data['customer_name'],
                'customer_phone' => $data['customer_phone'],
                'order_type' => $data['order_type'],
                'address' => $data['order_type'] === 'delivery' ? $data['address'] : null,
                'address_details' => $data['order_type'] === 'delivery' ? ($data['address_details'] ?? null) : null,
                'lat' => $data['order_type'] === 'delivery' && isset($data['lat']) ? $data['lat'] : null,
                'lng' => $data['order_type'] === 'delivery' && isset($data['lng']) ? $data['lng'] : null,
                'distance_km' => $quote['distance_km'],
                'branch_id' => $quote['branch']['id'] ?: null,
                'branch_name' => $quote['branch']['name'] ?: null,
                'branch_address' => $quote['branch']['address'] ?: null,
                'telegram_chat_id' => $tgUser ? (string)$tgUser['id'] : null,
                'comment' => $data['comment'] ?? null,
                'subtotal' => $quote['subtotal'],
                'discount' => $quote['discount'],
                'bonus_used' => $quote['bonus_used'],
                'delivery_fee' => $quote['delivery_fee'],
                'total' => $quote['total'],
                'bonus_earned' => $quote['bonus_earned'],
                'promo_code_id' => $quote['promo']['id'] ?? null,
                'promo_code' => $quote['promo']['code'] ?? null,
                'payment_method' => $data['payment_method'],
                'payment_status' => $isOnline ? 'pending' : 'unpaid',
                'status' => 'new',
            ]);

            foreach ($quote['items'] as $line) {
                Db::insert('order_items', [
                    'order_id' => $orderId,
                    'product_id' => $line['product_id'],
                    'product_name' => $line['name'],
                    'product_image' => $line['image'],
                    'options_json' => json_encode($line['options'], JSON_UNESCAPED_UNICODE),
                    'unit_price' => $line['unit_price'],
                    'quantity' => $line['quantity'],
                    'line_total' => $line['line_total'],
                ]);
            }
            Db::insert('order_status_history', ['order_id' => $orderId, 'status' => 'new', 'note' => 'Buyurtma qabul qilindi']);

            if ($quote['promo']) {
                Db::query('UPDATE promo_codes SET used_count = used_count + 1 WHERE id = ?', [$quote['promo']['id']]);
            }
            if ($user && $quote['bonus_used'] > 0) {
                Db::query('UPDATE users SET bonus_balance = bonus_balance - ? WHERE id = ?', [$quote['bonus_used'], $user['id']]);
                Db::insert('bonus_transactions', [
                    'user_id' => $user['id'], 'order_id' => $orderId, 'amount' => -$quote['bonus_used'],
                    'type' => 'spend', 'note' => 'Buyurtma uchun to\'lov',
                ]);
            }
            return self::find($orderId);
        });

        Telegram::notifyNewOrder($order);
        $result = ['order' => self::present($order, true)];
        if (in_array($order['payment_method'], ['click', 'payme'], true)) {
            $result['payment_url'] = PaymentGateway::paymentUrl($order);
        }
        return $result;
    }

    public static function find(int $id): ?array
    {
        return Db::one('SELECT * FROM orders WHERE id = ?', [$id]);
    }

    public static function changeStatus(int $orderId, string $status, ?int $adminId, ?string $note = null, bool $force = false): array
    {
        if (!in_array($status, self::STATUSES, true)) {
            throw HttpException::unprocessable('Noma\'lum status');
        }
        $before = Db::value('SELECT status FROM orders WHERE id = ?', [$orderId]);
        $updated = Db::transaction(function () use ($orderId, $status, $adminId, $note, $force) {
            $order = Db::one('SELECT * FROM orders WHERE id = ? FOR UPDATE', [$orderId]);
            if (!$order) {
                throw HttpException::notFound('Buyurtma topilmadi');
            }
            if ($order['status'] === $status) {
                return $order;
            }
            if (!$force && !in_array($status, self::TRANSITIONS[$order['status']], true)) {
                throw HttpException::unprocessable(sprintf(
                    '"%s" holatidan "%s" holatiga o\'tib bo\'lmaydi',
                    self::STATUS_LABELS[$order['status']],
                    self::STATUS_LABELS[$status]
                ));
            }
            $upd = ['status' => $status];
            if ($status === 'cancelled') {
                $upd['cancel_reason'] = $note;
            }
            Db::update('orders', $upd, 'id = :id', ['id' => $orderId]);
            Db::insert('order_status_history', [
                'order_id' => $orderId,
                'status' => $status,
                'note' => $note ? mb_substr($note, 0, 255) : self::STATUS_LABELS[$status],
                'admin_id' => $adminId,
            ]);

            $userId = $order['user_id'] ? (int)$order['user_id'] : null;
            if ($status === 'delivered') {
                if ($order['payment_method'] === 'cash' || $order['payment_method'] === 'card_courier') {
                    Db::update('orders', ['payment_status' => 'paid'], 'id = :id', ['id' => $orderId]);
                }
                if ($userId && (int)$order['bonus_earned'] > 0) {
                    Db::query('UPDATE users SET bonus_balance = bonus_balance + ? WHERE id = ?', [(int)$order['bonus_earned'], $userId]);
                    Db::insert('bonus_transactions', [
                        'user_id' => $userId, 'order_id' => $orderId, 'amount' => (int)$order['bonus_earned'],
                        'type' => 'earn', 'note' => "Buyurtma #{$order['code']} uchun keshbek",
                    ]);
                }
                $items = Db::all('SELECT product_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL', [$orderId]);
                foreach ($items as $it) {
                    Db::query('UPDATE products SET sold_count = sold_count + ? WHERE id = ?', [(int)$it['quantity'], (int)$it['product_id']]);
                }
            }
            if ($status === 'cancelled') {
                if ($userId && (int)$order['bonus_used'] > 0) {
                    Db::query('UPDATE users SET bonus_balance = bonus_balance + ? WHERE id = ?', [(int)$order['bonus_used'], $userId]);
                    Db::insert('bonus_transactions', [
                        'user_id' => $userId, 'order_id' => $orderId, 'amount' => (int)$order['bonus_used'],
                        'type' => 'refund', 'note' => "Bekor qilingan buyurtma #{$order['code']}",
                    ]);
                }
                if ($order['promo_code_id']) {
                    Db::query('UPDATE promo_codes SET used_count = GREATEST(used_count - 1, 0) WHERE id = ?', [(int)$order['promo_code_id']]);
                }
                if ($order['payment_status'] === 'pending') {
                    Db::update('orders', ['payment_status' => 'failed'], 'id = :id', ['id' => $orderId]);
                }
            }
            return self::find($orderId);
        });
        if ($before !== $updated['status']) {
            Telegram::notifyCustomer($updated);
        }
        return $updated;
    }

    /** Public representation of an order (for customer and admin). */
    public static function present(array $o, bool $withSecret = false, bool $admin = false): array
    {
        $items = Db::all('SELECT id, product_id, product_name, product_image, options_json, unit_price, quantity, line_total FROM order_items WHERE order_id = ? ORDER BY id', [$o['id']]);
        $history = Db::all('SELECT status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id', [$o['id']]);
        $out = [
            'id' => (int)$o['id'],
            'code' => $o['code'],
            'status' => $o['status'],
            'status_label' => self::STATUS_LABELS[$o['status']] ?? $o['status'],
            'order_type' => $o['order_type'],
            'customer_name' => $o['customer_name'],
            'customer_phone' => $o['customer_phone'],
            'address' => $o['address'],
            'address_details' => $o['address_details'],
            'lat' => $o['lat'] !== null ? (float)$o['lat'] : null,
            'lng' => $o['lng'] !== null ? (float)$o['lng'] : null,
            'distance_km' => $o['distance_km'] !== null ? (float)$o['distance_km'] : null,
            'branch' => !empty($o['branch_name']) ? ['id' => (int)$o['branch_id'], 'name' => $o['branch_name'], 'address' => $o['branch_address']] : null,
            'comment' => $o['comment'],
            'subtotal' => (int)$o['subtotal'],
            'discount' => (int)$o['discount'],
            'bonus_used' => (int)$o['bonus_used'],
            'bonus_earned' => (int)$o['bonus_earned'],
            'delivery_fee' => (int)$o['delivery_fee'],
            'total' => (int)$o['total'],
            'promo_code' => $o['promo_code'],
            'payment_method' => $o['payment_method'],
            'payment_status' => $o['payment_status'],
            'cancel_reason' => $o['cancel_reason'],
            'created_at' => $o['created_at'],
            'updated_at' => $o['updated_at'],
            'items' => array_map(static fn($i) => [
                'id' => (int)$i['id'],
                'product_id' => $i['product_id'] !== null ? (int)$i['product_id'] : null,
                'name' => $i['product_name'],
                'image' => $i['product_image'],
                'options' => json_decode((string)$i['options_json'], true) ?: [],
                'unit_price' => (int)$i['unit_price'],
                'quantity' => (int)$i['quantity'],
                'line_total' => (int)$i['line_total'],
            ], $items),
            'history' => $history,
            'can_cancel' => $o['status'] === 'new' && $o['payment_status'] !== 'paid',
            'can_pay' => in_array($o['payment_method'], ['click', 'payme'], true)
                && in_array($o['payment_status'], ['pending', 'failed'], true)
                && $o['status'] !== 'cancelled',
        ];
        if ($withSecret) {
            $out['access_token'] = $o['access_token'];
        }
        if ($admin) {
            $out['user_id'] = $o['user_id'] !== null ? (int)$o['user_id'] : null;
            $out['allowed_statuses'] = self::TRANSITIONS[$o['status']];
            $out['payments'] = Db::all('SELECT provider, provider_transaction_id, amount, status, created_at FROM payments WHERE order_id = ? ORDER BY id', [$o['id']]);
        }
        return $out;
    }
}
