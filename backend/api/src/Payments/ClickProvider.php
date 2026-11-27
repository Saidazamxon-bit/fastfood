<?php
declare(strict_types=1);

namespace App\Payments;

use App\Core\Config;
use App\Core\Db;

/**
 * CLICK SHOP API (Prepare / Complete).
 * Docs: https://docs.click.uz/click-api-request/
 * Endpoints to register in the CLICK merchant cabinet:
 *   Prepare URL:  https://your-site.uz/api/payments/click/prepare
 *   Complete URL: https://your-site.uz/api/payments/click/complete
 */
final class ClickProvider
{
    private const OK = 0;
    private const SIGN_FAILED = -1;
    private const BAD_AMOUNT = -2;
    private const ACTION_NOT_FOUND = -3;
    private const ALREADY_PAID = -4;
    private const ORDER_NOT_FOUND = -5;
    private const TX_NOT_FOUND = -6;
    private const BAD_REQUEST = -8;
    private const TX_CANCELLED = -9;

    public static function checkoutUrl(array $order): string
    {
        $c = Config::get('payments.click');
        return 'https://my.click.uz/services/pay?' . http_build_query([
            'service_id' => $c['service_id'],
            'merchant_id' => $c['merchant_id'],
            'merchant_user_id' => $c['merchant_user_id'] ?? '',
            'amount' => number_format((int)$order['total'], 2, '.', ''),
            'transaction_param' => $order['code'],
            'return_url' => PaymentGateway::returnUrl($order),
        ]);
    }

    private static function reply(array $p, int $error, string $note, array $extra = []): array
    {
        return array_merge([
            'click_trans_id' => $p['click_trans_id'] ?? null,
            'merchant_trans_id' => $p['merchant_trans_id'] ?? null,
            'error' => $error,
            'error_note' => $note,
        ], $extra);
    }

    private static function checkCommon(array $p, int $action): ?array
    {
        foreach (['click_trans_id', 'service_id', 'merchant_trans_id', 'amount', 'action', 'sign_time', 'sign_string'] as $k) {
            if (!isset($p[$k]) || $p[$k] === '') {
                return self::reply($p, self::BAD_REQUEST, 'Error in request from click');
            }
        }
        if ((int)$p['action'] !== $action) {
            return self::reply($p, self::ACTION_NOT_FOUND, 'Action not found');
        }
        $c = Config::get('payments.click');
        $signSource = $p['click_trans_id'] . $p['service_id'] . $c['secret_key'] . $p['merchant_trans_id']
            . ($action === 1 ? ($p['merchant_prepare_id'] ?? '') : '')
            . $p['amount'] . $p['action'] . $p['sign_time'];
        if ((string)$p['service_id'] !== (string)$c['service_id'] || !hash_equals(md5($signSource), (string)$p['sign_string'])) {
            return self::reply($p, self::SIGN_FAILED, 'SIGN CHECK FAILED!');
        }
        return null;
    }

    public static function prepare(array $p): array
    {
        if (!PaymentGateway::isAvailable('click')) {
            return self::reply($p, self::BAD_REQUEST, 'Click is not configured');
        }
        if ($err = self::checkCommon($p, 0)) {
            return $err;
        }
        $order = Db::one('SELECT * FROM orders WHERE code = ?', [(string)$p['merchant_trans_id']]);
        if (!$order || $order['payment_method'] !== 'click') {
            return self::reply($p, self::ORDER_NOT_FOUND, 'Order not found');
        }
        if ($order['payment_status'] === 'paid') {
            return self::reply($p, self::ALREADY_PAID, 'Already paid');
        }
        if ($order['status'] === 'cancelled') {
            return self::reply($p, self::TX_CANCELLED, 'Transaction cancelled');
        }
        if (abs((float)$p['amount'] - (int)$order['total']) > 0.01) {
            return self::reply($p, self::BAD_AMOUNT, 'Incorrect parameter amount');
        }
        $existing = Db::one("SELECT * FROM payments WHERE provider = 'click' AND provider_transaction_id = ?", [(string)$p['click_trans_id']]);
        $paymentId = $existing ? (int)$existing['id'] : Db::insert('payments', [
            'order_id' => (int)$order['id'],
            'provider' => 'click',
            'provider_transaction_id' => (string)$p['click_trans_id'],
            'amount' => (int)$order['total'],
            'status' => 'prepared',
            'payload' => json_encode($p, JSON_UNESCAPED_UNICODE),
        ]);
        return self::reply($p, self::OK, 'Success', ['merchant_prepare_id' => $paymentId]);
    }

    public static function complete(array $p): array
    {
        if (!PaymentGateway::isAvailable('click')) {
            return self::reply($p, self::BAD_REQUEST, 'Click is not configured');
        }
        if ($err = self::checkCommon($p, 1)) {
            return $err;
        }
        return Db::transaction(function () use ($p) {
            $payment = Db::one(
                "SELECT * FROM payments WHERE id = ? AND provider = 'click' AND provider_transaction_id = ? FOR UPDATE",
                [(int)($p['merchant_prepare_id'] ?? 0), (string)$p['click_trans_id']]
            );
            if (!$payment) {
                return self::reply($p, self::TX_NOT_FOUND, 'Transaction does not exist');
            }
            $order = Db::one('SELECT * FROM orders WHERE id = ? FOR UPDATE', [(int)$payment['order_id']]);
            if (!$order || $order['code'] !== (string)$p['merchant_trans_id']) {
                return self::reply($p, self::ORDER_NOT_FOUND, 'Order not found');
            }
            if ($payment['status'] === 'paid' || $order['payment_status'] === 'paid') {
                return self::reply($p, self::ALREADY_PAID, 'Already paid', ['merchant_confirm_id' => (int)$payment['id']]);
            }
            if ($payment['status'] === 'cancelled') {
                return self::reply($p, self::TX_CANCELLED, 'Transaction cancelled');
            }
            if (abs((float)$p['amount'] - (int)$order['total']) > 0.01) {
                return self::reply($p, self::BAD_AMOUNT, 'Incorrect parameter amount');
            }
            // CLICK reports a failed payment with a negative "error"
            if ((int)($p['error'] ?? 0) < 0) {
                Db::update('payments', ['status' => 'cancelled'], 'id = :id', ['id' => (int)$payment['id']]);
                Db::update('orders', ['payment_status' => 'failed'], 'id = :id', ['id' => (int)$order['id']]);
                return self::reply($p, self::TX_CANCELLED, 'Transaction cancelled');
            }
            if ($order['status'] === 'cancelled') {
                Db::update('payments', ['status' => 'cancelled'], 'id = :id', ['id' => (int)$payment['id']]);
                return self::reply($p, self::TX_CANCELLED, 'Transaction cancelled');
            }
            Db::update('payments', ['status' => 'paid', 'perform_time' => (int)(microtime(true) * 1000)], 'id = :id', ['id' => (int)$payment['id']]);
            Db::update('orders', ['payment_status' => 'paid'], 'id = :id', ['id' => (int)$order['id']]);
            Db::insert('order_status_history', ['order_id' => (int)$order['id'], 'status' => $order['status'], 'note' => 'CLICK orqali to\'landi']);
            return self::reply($p, self::OK, 'Success', ['merchant_confirm_id' => (int)$payment['id']]);
        });
    }
}
