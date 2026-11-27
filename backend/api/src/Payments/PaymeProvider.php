<?php
declare(strict_types=1);

namespace App\Payments;

use App\Core\Config;
use App\Core\Db;

/**
 * Payme Merchant API (JSON-RPC 2.0).
 * Docs: https://developer.help.paycom.uz/metody-merchant-api/
 * Endpoint to register in the Payme business cabinet:
 *   https://your-site.uz/api/payments/payme
 * Account field: order_id (numeric order id)
 */
final class PaymeProvider
{
    private const TIMEOUT_MS = 43_200_000; // 12 hours

    private const STATE_CREATED = 1;
    private const STATE_PERFORMED = 2;
    private const STATE_CANCELLED = -1;
    private const STATE_CANCELLED_AFTER_PERFORM = -2;

    public static function checkoutUrl(array $order): string
    {
        $c = Config::get('payments.payme');
        $base = !empty($c['test_mode']) ? 'https://checkout.test.paycom.uz/' : 'https://checkout.paycom.uz/';
        $params = sprintf(
            'm=%s;ac.order_id=%d;a=%d;c=%s;l=uz',
            $c['merchant_id'],
            (int)$order['id'],
            (int)$order['total'] * 100,
            PaymentGateway::returnUrl($order)
        );
        return $base . base64_encode($params);
    }

    private static function now(): int
    {
        return (int)floor(microtime(true) * 1000);
    }

    private static function error(mixed $id, int $code, string $uz, ?string $data = null): array
    {
        $msg = ['uz' => $uz, 'ru' => $uz, 'en' => $uz];
        $err = ['code' => $code, 'message' => $msg];
        if ($data !== null) {
            $err['data'] = $data;
        }
        return ['jsonrpc' => '2.0', 'id' => $id, 'error' => $err];
    }

    private static function ok(mixed $id, array $result): array
    {
        return ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result];
    }

    public static function handle(string $rawBody, ?string $authHeader): array
    {
        $req = json_decode($rawBody, true);
        $id = is_array($req) ? ($req['id'] ?? null) : null;

        $c = Config::get('payments.payme', []);
        if (!PaymentGateway::isAvailable('payme')) {
            return self::error($id, -32504, 'Payme sozlanmagan');
        }
        $expected = 'Basic ' . base64_encode('Paycom:' . $c['key']);
        if (!$authHeader || !hash_equals($expected, trim($authHeader))) {
            return self::error($id, -32504, 'Avtorizatsiya xatosi');
        }
        if (!is_array($req) || !isset($req['method'])) {
            return self::error($id, -32700, 'JSON parse xatosi');
        }
        $p = is_array($req['params'] ?? null) ? $req['params'] : [];

        try {
            return match ($req['method']) {
                'CheckPerformTransaction' => self::checkPerform($id, $p),
                'CreateTransaction' => self::create($id, $p),
                'PerformTransaction' => self::perform($id, $p),
                'CancelTransaction' => self::cancel($id, $p),
                'CheckTransaction' => self::check($id, $p),
                'GetStatement' => self::statement($id, $p),
                default => self::error($id, -32601, 'Metod topilmadi'),
            };
        } catch (\Throwable $e) {
            error_log('[payme] ' . $e->getMessage());
            return self::error($id, -32400, 'Ichki xato');
        }
    }

    /** Validates order & amount. Returns [order, errorResponse|null]. */
    private static function validateOrder(mixed $id, array $p, bool $lock = false): array
    {
        $orderId = (int)($p['account']['order_id'] ?? 0);
        $order = $orderId ? Db::one('SELECT * FROM orders WHERE id = ?' . ($lock ? ' FOR UPDATE' : ''), [$orderId]) : null;
        if (!$order || $order['payment_method'] !== 'payme') {
            return [null, self::error($id, -31050, 'Buyurtma topilmadi', 'order_id')];
        }
        if ($order['status'] === 'cancelled' || $order['payment_status'] === 'paid' || $order['payment_status'] === 'refunded') {
            return [null, self::error($id, -31051, 'Buyurtmani to\'lab bo\'lmaydi', 'order_id')];
        }
        if ((int)($p['amount'] ?? -1) !== (int)$order['total'] * 100) {
            return [null, self::error($id, -31001, 'Noto\'g\'ri summa')];
        }
        return [$order, null];
    }

    private static function checkPerform(mixed $id, array $p): array
    {
        [$order, $err] = self::validateOrder($id, $p);
        if ($err) {
            return $err;
        }
        $active = Db::value("SELECT id FROM payments WHERE provider = 'payme' AND order_id = ? AND state = 1", [(int)$order['id']]);
        if ($active) {
            return self::error($id, -31052, 'Buyurtma bo\'yicha to\'lov kutilmoqda', 'order_id');
        }
        return self::ok($id, ['allow' => true]);
    }

    private static function findTx(string $txId, bool $lock = false): ?array
    {
        return Db::one("SELECT * FROM payments WHERE provider = 'payme' AND provider_transaction_id = ?" . ($lock ? ' FOR UPDATE' : ''), [$txId]);
    }

    private static function cancelTimedOut(array $tx): void
    {
        Db::update('payments', ['state' => self::STATE_CANCELLED, 'status' => 'cancelled', 'reason' => 4, 'cancel_time' => self::now()], 'id = :id', ['id' => (int)$tx['id']]);
        Db::update('orders', ['payment_status' => 'failed'], "id = :id AND payment_status <> 'paid'", ['id' => (int)$tx['order_id']]);
    }

    private static function create(mixed $id, array $p): array
    {
        $txId = (string)($p['id'] ?? '');
        if ($txId === '') {
            return self::error($id, -32600, 'Noto\'g\'ri so\'rov');
        }
        return Db::transaction(function () use ($id, $p, $txId) {
            $tx = self::findTx($txId, true);
            if ($tx) {
                if ((int)$tx['state'] !== self::STATE_CREATED) {
                    return self::error($id, -31008, 'Operatsiyani bajarib bo\'lmaydi');
                }
                if (self::now() - (int)$tx['create_time'] > self::TIMEOUT_MS) {
                    self::cancelTimedOut($tx);
                    return self::error($id, -31008, 'Tranzaksiya muddati tugagan');
                }
                return self::ok($id, ['create_time' => (int)$tx['create_time'], 'transaction' => (string)$tx['id'], 'state' => self::STATE_CREATED]);
            }
            [$order, $err] = self::validateOrder($id, $p, true);
            if ($err) {
                return $err;
            }
            $active = Db::value("SELECT id FROM payments WHERE provider = 'payme' AND order_id = ? AND state = 1", [(int)$order['id']]);
            if ($active) {
                return self::error($id, -31052, 'Buyurtma bo\'yicha boshqa to\'lov kutilmoqda', 'order_id');
            }
            $createTime = self::now();
            $pid = Db::insert('payments', [
                'order_id' => (int)$order['id'],
                'provider' => 'payme',
                'provider_transaction_id' => $txId,
                'amount' => (int)$order['total'],
                'state' => self::STATE_CREATED,
                'status' => 'created',
                'create_time' => $createTime,
                'payload' => json_encode($p, JSON_UNESCAPED_UNICODE),
            ]);
            return self::ok($id, ['create_time' => $createTime, 'transaction' => (string)$pid, 'state' => self::STATE_CREATED]);
        });
    }

    private static function perform(mixed $id, array $p): array
    {
        return Db::transaction(function () use ($id, $p) {
            $tx = self::findTx((string)($p['id'] ?? ''), true);
            if (!$tx) {
                return self::error($id, -31003, 'Tranzaksiya topilmadi');
            }
            $state = (int)$tx['state'];
            if ($state === self::STATE_PERFORMED) {
                return self::ok($id, ['transaction' => (string)$tx['id'], 'perform_time' => (int)$tx['perform_time'], 'state' => self::STATE_PERFORMED]);
            }
            if ($state !== self::STATE_CREATED) {
                return self::error($id, -31008, 'Operatsiyani bajarib bo\'lmaydi');
            }
            if (self::now() - (int)$tx['create_time'] > self::TIMEOUT_MS) {
                self::cancelTimedOut($tx);
                return self::error($id, -31008, 'Tranzaksiya muddati tugagan');
            }
            $order = Db::one('SELECT * FROM orders WHERE id = ? FOR UPDATE', [(int)$tx['order_id']]);
            if (!$order || $order['status'] === 'cancelled') {
                return self::error($id, -31008, 'Buyurtma bekor qilingan');
            }
            $performTime = self::now();
            Db::update('payments', ['state' => self::STATE_PERFORMED, 'status' => 'paid', 'perform_time' => $performTime], 'id = :id', ['id' => (int)$tx['id']]);
            Db::update('orders', ['payment_status' => 'paid'], 'id = :id', ['id' => (int)$order['id']]);
            Db::insert('order_status_history', ['order_id' => (int)$order['id'], 'status' => $order['status'], 'note' => 'Payme orqali to\'landi']);
            return self::ok($id, ['transaction' => (string)$tx['id'], 'perform_time' => $performTime, 'state' => self::STATE_PERFORMED]);
        });
    }

    private static function cancel(mixed $id, array $p): array
    {
        return Db::transaction(function () use ($id, $p) {
            $tx = self::findTx((string)($p['id'] ?? ''), true);
            if (!$tx) {
                return self::error($id, -31003, 'Tranzaksiya topilmadi');
            }
            $state = (int)$tx['state'];
            $reason = isset($p['reason']) ? (int)$p['reason'] : null;
            if ($state === self::STATE_CANCELLED || $state === self::STATE_CANCELLED_AFTER_PERFORM) {
                return self::ok($id, ['transaction' => (string)$tx['id'], 'cancel_time' => (int)$tx['cancel_time'], 'state' => $state]);
            }
            $order = Db::one('SELECT * FROM orders WHERE id = ? FOR UPDATE', [(int)$tx['order_id']]);
            $cancelTime = self::now();
            if ($state === self::STATE_CREATED) {
                Db::update('payments', ['state' => self::STATE_CANCELLED, 'status' => 'cancelled', 'reason' => $reason, 'cancel_time' => $cancelTime], 'id = :id', ['id' => (int)$tx['id']]);
                if ($order && $order['payment_status'] !== 'paid') {
                    Db::update('orders', ['payment_status' => 'failed'], 'id = :id', ['id' => (int)$order['id']]);
                }
                return self::ok($id, ['transaction' => (string)$tx['id'], 'cancel_time' => $cancelTime, 'state' => self::STATE_CANCELLED]);
            }
            // performed: refund only if food was not delivered yet
            if ($order && $order['status'] === 'delivered') {
                return self::error($id, -31007, 'Buyurtma yetkazilgan, bekor qilib bo\'lmaydi');
            }
            Db::update('payments', ['state' => self::STATE_CANCELLED_AFTER_PERFORM, 'status' => 'cancelled', 'reason' => $reason, 'cancel_time' => $cancelTime], 'id = :id', ['id' => (int)$tx['id']]);
            if ($order) {
                Db::update('orders', ['payment_status' => 'refunded'], 'id = :id', ['id' => (int)$order['id']]);
                Db::insert('order_status_history', ['order_id' => (int)$order['id'], 'status' => $order['status'], 'note' => 'Payme to\'lovi qaytarildi']);
            }
            return self::ok($id, ['transaction' => (string)$tx['id'], 'cancel_time' => $cancelTime, 'state' => self::STATE_CANCELLED_AFTER_PERFORM]);
        });
    }

    private static function check(mixed $id, array $p): array
    {
        $tx = self::findTx((string)($p['id'] ?? ''));
        if (!$tx) {
            return self::error($id, -31003, 'Tranzaksiya topilmadi');
        }
        return self::ok($id, [
            'create_time' => (int)$tx['create_time'],
            'perform_time' => (int)($tx['perform_time'] ?? 0),
            'cancel_time' => (int)($tx['cancel_time'] ?? 0),
            'transaction' => (string)$tx['id'],
            'state' => (int)$tx['state'],
            'reason' => $tx['reason'] !== null ? (int)$tx['reason'] : null,
        ]);
    }

    private static function statement(mixed $id, array $p): array
    {
        $rows = Db::all(
            "SELECT * FROM payments WHERE provider = 'payme' AND create_time BETWEEN ? AND ? ORDER BY create_time",
            [(int)($p['from'] ?? 0), (int)($p['to'] ?? 0)]
        );
        return self::ok($id, ['transactions' => array_map(static fn($t) => [
            'id' => $t['provider_transaction_id'],
            'time' => (int)$t['create_time'],
            'amount' => (int)$t['amount'] * 100,
            'account' => ['order_id' => (int)$t['order_id']],
            'create_time' => (int)$t['create_time'],
            'perform_time' => (int)($t['perform_time'] ?? 0),
            'cancel_time' => (int)($t['cancel_time'] ?? 0),
            'transaction' => (string)$t['id'],
            'state' => (int)$t['state'],
            'reason' => $t['reason'] !== null ? (int)$t['reason'] : null,
        ], $rows)]);
    }
}
