<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Auth;
use App\Core\Db;
use App\Core\HttpException;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Validator;

final class AuthController
{
    public function register(Request $req): array
    {
        $d = Validator::validate($req->json(), [
            'name' => 'required|string|min:2|max:100',
            'phone' => 'required|phone',
            'password' => 'required|string|min:8|max:72',
        ]);
        RateLimiter::check('register', $req->ip(), $req, 10, 60, 10);
        if (Db::value('SELECT id FROM users WHERE phone = ?', [$d['phone']])) {
            throw HttpException::unprocessable('Bu raqam allaqachon ro\'yxatdan o\'tgan', ['phone' => 'Raqam band. Kirish sahifasidan foydalaning.']);
        }
        RateLimiter::hit('register', $req->ip(), $req);
        $id = Db::insert('users', [
            'name' => $d['name'],
            'phone' => $d['phone'],
            'password_hash' => password_hash($d['password'], PASSWORD_DEFAULT),
        ]);
        // Link earlier guest orders made with the same phone
        Db::query('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND customer_phone = ?', [$id, $d['phone']]);
        $token = Auth::issueToken('user', $id, $req);
        return ['token' => $token, 'user' => $this->userPayload($id)];
    }

    public function login(Request $req): array
    {
        $d = Validator::validate($req->json(), [
            'phone' => 'required|phone',
            'password' => 'required|string|max:72',
        ]);
        RateLimiter::check('user_login', $d['phone'], $req);
        $u = Db::one('SELECT id, password_hash, is_blocked FROM users WHERE phone = ?', [$d['phone']]);
        if (!$u || !password_verify($d['password'], $u['password_hash'])) {
            RateLimiter::hit('user_login', $d['phone'], $req);
            throw HttpException::unprocessable('Telefon raqam yoki parol noto\'g\'ri');
        }
        if ($u['is_blocked']) {
            throw HttpException::forbidden('Hisobingiz bloklangan. Qo\'llab-quvvatlash xizmatiga murojaat qiling.');
        }
        RateLimiter::clear('user_login', $d['phone']);
        if (password_needs_rehash($u['password_hash'], PASSWORD_DEFAULT)) {
            Db::update('users', ['password_hash' => password_hash($d['password'], PASSWORD_DEFAULT)], 'id = :id', ['id' => (int)$u['id']]);
        }
        return ['token' => Auth::issueToken('user', (int)$u['id'], $req), 'user' => $this->userPayload((int)$u['id'])];
    }

    public function logout(Request $req): array
    {
        Auth::revoke($req);
        return ['ok' => true];
    }

    public function me(Request $req): array
    {
        $u = Auth::requireUser($req);
        return $this->userPayload((int)$u['id']);
    }

    public function userPayload(int $id): array
    {
        $u = Db::one('SELECT id, name, phone, email, bonus_balance, created_at FROM users WHERE id = ?', [$id]);
        $u['id'] = (int)$u['id'];
        $u['bonus_balance'] = (int)$u['bonus_balance'];
        $u['orders_count'] = (int)Db::value('SELECT COUNT(*) FROM orders WHERE user_id = ?', [$id]);
        $u['favorites'] = array_map('intval', array_column(Db::all('SELECT product_id FROM favorites WHERE user_id = ?', [$id]), 'product_id'));
        return $u;
    }
}
