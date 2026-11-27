<?php
declare(strict_types=1);

namespace App\Core;

final class Auth
{
    private static ?array $user = null;
    private static ?array $admin = null;

    public static function issueToken(string $type, int $id, Request $req): string
    {
        $token = bin2hex(random_bytes(32));
        $ttl = $type === 'admin'
            ? (int)Config::get('auth.admin_token_ttl_hours', 12) * 3600
            : (int)Config::get('auth.user_token_ttl_days', 60) * 86400;
        Db::insert('auth_tokens', [
            'token_hash' => hash('sha256', $token),
            'subject_type' => $type,
            'subject_id' => $id,
            'user_agent' => $req->userAgent(),
            'expires_at' => date('Y-m-d H:i:s', time() + $ttl),
        ]);
        // Opportunistic cleanup of expired tokens
        if (random_int(1, 50) === 1) {
            Db::query('DELETE FROM auth_tokens WHERE expires_at < NOW()');
        }
        return $token;
    }

    public static function revoke(Request $req): void
    {
        $t = $req->bearerToken();
        if ($t) {
            Db::query('DELETE FROM auth_tokens WHERE token_hash = ?', [hash('sha256', $t)]);
        }
    }

    private static function resolve(Request $req, string $type): ?array
    {
        $t = $req->bearerToken();
        if (!$t) {
            return null;
        }
        $row = Db::one(
            'SELECT subject_id FROM auth_tokens WHERE token_hash = ? AND subject_type = ? AND expires_at > NOW()',
            [hash('sha256', $t), $type]
        );
        if (!$row) {
            return null;
        }
        if ($type === 'admin') {
            return Db::one('SELECT id, name, email, role FROM admins WHERE id = ? AND is_active = 1', [(int)$row['subject_id']]);
        }
        return Db::one(
            'SELECT id, name, phone, email, bonus_balance, created_at FROM users WHERE id = ? AND is_blocked = 0',
            [(int)$row['subject_id']]
        );
    }

    /** Optional customer — null for guests */
    public static function user(Request $req): ?array
    {
        return self::$user ??= self::resolve($req, 'user');
    }

    public static function requireUser(Request $req): array
    {
        $u = self::user($req);
        if (!$u) {
            throw HttpException::unauthorized('Iltimos, tizimga kiring');
        }
        return $u;
    }

    public static function admin(Request $req): ?array
    {
        return self::$admin ??= self::resolve($req, 'admin');
    }

    /** Middleware factory */
    public static function adminMiddleware(array $roles = []): callable
    {
        return static function (Request $req) use ($roles): void {
            $a = self::admin($req);
            if (!$a) {
                throw HttpException::unauthorized('Admin sifatida kiring');
            }
            if ($roles && !in_array($a['role'], $roles, true)) {
                throw HttpException::forbidden('Bu bo\'lim uchun ruxsatingiz yo\'q');
            }
        };
    }

    public static function userMiddleware(): callable
    {
        return static function (Request $req): void {
            self::requireUser($req);
        };
    }

    public static function reset(): void
    {
        self::$user = null;
        self::$admin = null;
    }
}
