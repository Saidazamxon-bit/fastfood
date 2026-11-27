<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Util;
use App\Core\Validator;
use App\Services\OrderService;

final class AccountController
{
    public function updateProfile(Request $req): array
    {
        $u = Auth::requireUser($req);
        $d = Validator::validate($req->json(), [
            'name' => 'required|string|min:2|max:100',
            'email' => 'email|max:150',
        ]);
        Db::update('users', ['name' => $d['name'], 'email' => $d['email'] ?? null], 'id = :id', ['id' => (int)$u['id']]);
        return (new AuthController())->userPayload((int)$u['id']);
    }

    public function changePassword(Request $req): array
    {
        $u = Auth::requireUser($req);
        $d = Validator::validate($req->json(), [
            'current_password' => 'required|string|max:72',
            'new_password' => 'required|string|min:8|max:72',
        ]);
        $hash = Db::value('SELECT password_hash FROM users WHERE id = ?', [$u['id']]);
        if (!password_verify($d['current_password'], (string)$hash)) {
            throw HttpException::unprocessable('Joriy parol noto\'g\'ri', ['current_password' => 'Noto\'g\'ri parol']);
        }
        Db::update('users', ['password_hash' => password_hash($d['new_password'], PASSWORD_DEFAULT)], 'id = :id', ['id' => (int)$u['id']]);
        // log out other devices
        $current = hash('sha256', (string)$req->bearerToken());
        Db::query("DELETE FROM auth_tokens WHERE subject_type = 'user' AND subject_id = ? AND token_hash <> ?", [$u['id'], $current]);
        return ['ok' => true];
    }

    public function orders(Request $req): array
    {
        $u = Auth::requireUser($req);
        [$page, $per, $offset] = Util::page($req, 10, 50);
        $rows = Db::all("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT $per OFFSET $offset", [$u['id']]);
        $total = (int)Db::value('SELECT COUNT(*) FROM orders WHERE user_id = ?', [$u['id']]);
        return [
            'data' => array_map(static fn($o) => OrderService::present($o, true), $rows),
            'meta' => ['page' => $page, 'per_page' => $per, 'total' => $total],
        ];
    }

    // ---- addresses
    public function addresses(Request $req): array
    {
        $u = Auth::requireUser($req);
        return array_map([$this, 'castAddress'], Db::all('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC', [$u['id']]));
    }

    private function castAddress(array $a): array
    {
        return [
            'id' => (int)$a['id'], 'label' => $a['label'], 'address' => $a['address'], 'details' => $a['details'],
            'entrance' => $a['entrance'], 'floor' => $a['floor'], 'apartment' => $a['apartment'],
            'lat' => $a['lat'] !== null ? (float)$a['lat'] : null, 'lng' => $a['lng'] !== null ? (float)$a['lng'] : null,
            'is_default' => (bool)$a['is_default'],
        ];
    }

    private function addressRules(): array
    {
        return [
            'label' => 'required|string|max:50',
            'address' => 'required|string|min:5|max:255',
            'details' => 'string|max:255',
            'entrance' => 'string|max:20',
            'floor' => 'string|max:20',
            'apartment' => 'string|max:20',
            'lat' => 'numeric|min:-90|max:90',
            'lng' => 'numeric|min:-180|max:180',
            'is_default' => 'bool',
        ];
    }

    public function createAddress(Request $req): array
    {
        $u = Auth::requireUser($req);
        $d = Validator::validate($req->json(), $this->addressRules());
        if ((int)Db::value('SELECT COUNT(*) FROM addresses WHERE user_id = ?', [$u['id']]) >= 10) {
            throw HttpException::unprocessable('Ko\'pi bilan 10 ta manzil saqlash mumkin');
        }
        return Db::transaction(function () use ($u, $d) {
            $isFirst = !Db::value('SELECT id FROM addresses WHERE user_id = ?', [$u['id']]);
            $default = !empty($d['is_default']) || $isFirst;
            if ($default) {
                Db::query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [$u['id']]);
            }
            $id = Db::insert('addresses', [
                'user_id' => $u['id'], 'label' => $d['label'], 'address' => $d['address'], 'details' => $d['details'] ?? null,
                'entrance' => $d['entrance'] ?? null, 'floor' => $d['floor'] ?? null, 'apartment' => $d['apartment'] ?? null,
                'lat' => $d['lat'] ?? null, 'lng' => $d['lng'] ?? null, 'is_default' => $default ? 1 : 0,
            ]);
            return $this->castAddress(Db::one('SELECT * FROM addresses WHERE id = ?', [$id]));
        });
    }

    public function updateAddress(Request $req): array
    {
        $u = Auth::requireUser($req);
        $id = (int)$req->param('id');
        if (!Db::value('SELECT id FROM addresses WHERE id = ? AND user_id = ?', [$id, $u['id']])) {
            throw HttpException::notFound('Manzil topilmadi');
        }
        $d = Validator::validate($req->json(), $this->addressRules());
        return Db::transaction(function () use ($u, $d, $id) {
            if (!empty($d['is_default'])) {
                Db::query('UPDATE addresses SET is_default = 0 WHERE user_id = ?', [$u['id']]);
            }
            Db::update('addresses', [
                'label' => $d['label'], 'address' => $d['address'], 'details' => $d['details'] ?? null,
                'entrance' => $d['entrance'] ?? null, 'floor' => $d['floor'] ?? null, 'apartment' => $d['apartment'] ?? null,
                'lat' => $d['lat'] ?? null, 'lng' => $d['lng'] ?? null,
            ] + (!empty($d['is_default']) ? ['is_default' => 1] : []), 'id = :id', ['id' => $id]);
            return $this->castAddress(Db::one('SELECT * FROM addresses WHERE id = ?', [$id]));
        });
    }

    public function deleteAddress(Request $req): array
    {
        $u = Auth::requireUser($req);
        $n = Db::query('DELETE FROM addresses WHERE id = ? AND user_id = ?', [(int)$req->param('id'), $u['id']])->rowCount();
        if (!$n) {
            throw HttpException::notFound('Manzil topilmadi');
        }
        if (!Db::value('SELECT id FROM addresses WHERE user_id = ? AND is_default = 1', [$u['id']])) {
            $last = Db::value('SELECT id FROM addresses WHERE user_id = ? ORDER BY id DESC LIMIT 1', [$u['id']]);
            if ($last) {
                Db::query('UPDATE addresses SET is_default = 1 WHERE id = ?', [(int)$last]);
            }
        }
        return ['ok' => true];
    }

    // ---- favorites
    public function favorites(Request $req): array
    {
        $u = Auth::requireUser($req);
        $rows = Db::all(
            'SELECT p.id, p.category_id, c.slug AS category_slug, p.name, p.slug, p.short_description, p.price, p.old_price, p.image, p.weight,
                    p.rating, p.rating_count, p.sold_count, p.is_popular, p.is_new, p.is_available
             FROM favorites f JOIN products p ON p.id = f.product_id JOIN categories c ON c.id = p.category_id
             WHERE f.user_id = ? AND p.is_active = 1 ORDER BY f.created_at DESC',
            [$u['id']]
        );
        return array_map([Util::class, 'castProduct'], $rows);
    }

    public function addFavorite(Request $req): array
    {
        $u = Auth::requireUser($req);
        $pid = (int)$req->param('id');
        if (!Db::value('SELECT id FROM products WHERE id = ? AND is_active = 1', [$pid])) {
            throw HttpException::notFound('Mahsulot topilmadi');
        }
        Db::insertIgnore('favorites', ['user_id' => (int)$u['id'], 'product_id' => $pid]);
        return ['ok' => true, 'is_favorite' => true];
    }

    public function removeFavorite(Request $req): array
    {
        $u = Auth::requireUser($req);
        Db::query('DELETE FROM favorites WHERE user_id = ? AND product_id = ?', [$u['id'], (int)$req->param('id')]);
        return ['ok' => true, 'is_favorite' => false];
    }

    // ---- bonuses
    public function bonuses(Request $req): array
    {
        $u = Auth::requireUser($req);
        $tx = Db::all(
            'SELECT b.id, b.amount, b.type, b.note, b.created_at, o.code AS order_code
             FROM bonus_transactions b LEFT JOIN orders o ON o.id = b.order_id
             WHERE b.user_id = ? ORDER BY b.id DESC LIMIT 100',
            [$u['id']]
        );
        $pending = (int)Db::value(
            "SELECT COALESCE(SUM(bonus_earned),0) FROM orders WHERE user_id = ? AND status NOT IN ('delivered','cancelled')",
            [$u['id']]
        );
        return [
            'balance' => (int)Db::value('SELECT bonus_balance FROM users WHERE id = ?', [$u['id']]),
            'pending' => $pending,
            'transactions' => array_map(static fn($t) => ['id' => (int)$t['id'], 'amount' => (int)$t['amount']] + $t, $tx),
        ];
    }
}
