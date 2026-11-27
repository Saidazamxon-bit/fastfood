<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Auth;
use App\Core\Db;
use App\Core\HttpException;
use App\Core\RateLimiter;
use App\Core\Request;
use App\Core\Validator;

final class AdminAuthController
{
    public function login(Request $req): array
    {
        $d = Validator::validate($req->json(), [
            'email' => 'required|email|max:150',
            'password' => 'required|string|max:72',
        ]);
        $email = strtolower($d['email']);
        RateLimiter::check('admin_login', $email, $req, null, 15, 20);
        $a = Db::one('SELECT id, password_hash, is_active FROM admins WHERE email = ?', [$email]);
        // constant-ish time: always run password_verify
        $hash = $a['password_hash'] ?? '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG';
        if (!password_verify($d['password'], $hash) || !$a || !$a['is_active']) {
            RateLimiter::hit('admin_login', $email, $req);
            throw HttpException::unprocessable('Email yoki parol noto\'g\'ri');
        }
        RateLimiter::clear('admin_login', $email);
        Db::update('admins', ['last_login_at' => date('Y-m-d H:i:s')], 'id = :id', ['id' => (int)$a['id']]);
        return [
            'token' => Auth::issueToken('admin', (int)$a['id'], $req),
            'admin' => Db::one('SELECT id, name, email, role FROM admins WHERE id = ?', [(int)$a['id']]),
        ];
    }

    public function me(Request $req): array
    {
        return Auth::admin($req);
    }

    public function logout(Request $req): array
    {
        Auth::revoke($req);
        return ['ok' => true];
    }

    public function changePassword(Request $req): array
    {
        $a = Auth::admin($req);
        $d = Validator::validate($req->json(), [
            'current_password' => 'required|string|max:72',
            'new_password' => 'required|string|min:10|max:72',
        ]);
        $hash = (string)Db::value('SELECT password_hash FROM admins WHERE id = ?', [$a['id']]);
        if (!password_verify($d['current_password'], $hash)) {
            throw HttpException::unprocessable('Joriy parol noto\'g\'ri', ['current_password' => 'Noto\'g\'ri parol']);
        }
        Db::update('admins', ['password_hash' => password_hash($d['new_password'], PASSWORD_DEFAULT)], 'id = :id', ['id' => (int)$a['id']]);
        $current = hash('sha256', (string)$req->bearerToken());
        Db::query("DELETE FROM auth_tokens WHERE subject_type = 'admin' AND subject_id = ? AND token_hash <> ?", [$a['id'], $current]);
        return ['ok' => true];
    }
}
