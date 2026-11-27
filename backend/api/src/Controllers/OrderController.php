<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\Db;
use App\Core\HttpException;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Payments\ClickProvider;
use App\Payments\PaymentGateway;
use App\Payments\PaymeProvider;
use App\Services\OrderService;

final class OrderController
{
    public function create(Request $req): array
    {
        // Anti-spam: max 10 orders / 10 min per IP
        RateLimiter::check('order', $req->ip(), $req, 10, 10, 10);
        $user = Auth::user($req);
        $result = OrderService::create($req->json(), $user);
        RateLimiter::hit('order', $req->ip(), $req);
        return $result;
    }

    /** Owner (by token) or the logged-in customer can see the order */
    private function findAccessible(Request $req): array
    {
        $code = strtoupper($req->param('code'));
        if (!preg_match('/^[A-Z0-9]{4,12}$/', $code)) {
            throw HttpException::notFound('Buyurtma topilmadi');
        }
        if ($req->query('phone')) {
            RateLimiter::check('track', $req->ip(), $req, 20, 15, 20);
        }
        $order = Db::one('SELECT * FROM orders WHERE code = ?', [$code]);
        if (!$order) {
            if ($req->query('phone')) {
                RateLimiter::hit('track', $req->ip(), $req);
            }
            throw HttpException::notFound('Buyurtma topilmadi');
        }
        $token = (string)($req->query('token') ?? $req->input('token', ''));
        $user = Auth::user($req);
        $isOwner = ($token !== '' && hash_equals($order['access_token'], $token))
            || ($user && (int)$order['user_id'] === (int)$user['id']);
        // Lookup by code + phone (guest "track my order" form), rate-limited against enumeration
        $phone = $req->query('phone');
        if (!$isOwner && $phone) {
            RateLimiter::check('track', $req->ip(), $req, 20, 15, 20);
            $norm = \App\Core\Validator::normalizePhone((string)$phone);
            $isOwner = $norm !== null && hash_equals($order['customer_phone'], $norm);
            if (!$isOwner) {
                RateLimiter::hit('track', $req->ip(), $req);
            }
        }
        if (!$isOwner) {
            throw HttpException::notFound('Buyurtma topilmadi');
        }
        return $order;
    }

    public function show(Request $req): array
    {
        $order = $this->findAccessible($req);
        $data = OrderService::present($order, true);
        $data['estimated_minutes'] = null;
        if (!in_array($order['status'], ['delivered', 'cancelled'], true)) {
            $max = (int)\App\Core\Settings::get('delivery_time_max');
            $elapsed = (int)floor((time() - strtotime($order['created_at'])) / 60);
            $data['estimated_minutes'] = max(5, $max - $elapsed);
        }
        return $data;
    }

    public function cancel(Request $req): array
    {
        $order = $this->findAccessible($req);
        if ($order['status'] !== 'new' || $order['payment_status'] === 'paid') {
            throw HttpException::unprocessable('Buyurtma tayyorlanishni boshlagan. Bekor qilish uchun restoranga qo\'ng\'iroq qiling.');
        }
        $o = OrderService::changeStatus((int)$order['id'], 'cancelled', null, 'Mijoz tomonidan bekor qilindi');
        return OrderService::present($o);
    }

    public function pay(Request $req): array
    {
        $order = $this->findAccessible($req);
        if (!OrderService::present($order)['can_pay']) {
            throw HttpException::unprocessable('Bu buyurtma uchun onlayn to\'lov mumkin emas');
        }
        return ['payment_url' => PaymentGateway::paymentUrl($order)];
    }

    // ---- payment provider callbacks (server-to-server)
    public function clickPrepare(Request $req): array
    {
        return ClickProvider::prepare($req->json());
    }

    public function clickComplete(Request $req): array
    {
        return ClickProvider::complete($req->json());
    }

    public function payme(Request $req): array
    {
        return PaymeProvider::handle($req->raw(), $req->header('Authorization'));
    }
}
