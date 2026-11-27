<?php
declare(strict_types=1);

namespace App\Core;

/** DB-backed limiter (works on shared hosting without Redis/APCu). */
final class RateLimiter
{
    public static function hit(string $scope, string $identifier, Request $req): void
    {
        Db::insert('login_attempts', ['scope' => $scope, 'identifier' => mb_substr($identifier, 0, 150), 'ip' => $req->ip()]);
    }

    public static function check(string $scope, string $identifier, Request $req, ?int $maxPerId = null, int $windowMin = 15, int $maxPerIp = 30): void
    {
        $maxPerId ??= (int)Config::get('auth.max_login_attempts', 5);
        $since = date('Y-m-d H:i:s', time() - $windowMin * 60);
        $byId = (int)Db::value(
            'SELECT COUNT(*) FROM login_attempts WHERE scope = ? AND identifier = ? AND created_at > ?',
            [$scope, $identifier, $since]
        );
        $byIp = (int)Db::value(
            'SELECT COUNT(*) FROM login_attempts WHERE scope = ? AND ip = ? AND created_at > ?',
            [$scope, $req->ip(), $since]
        );
        if ($byId >= $maxPerId || $byIp >= $maxPerIp) {
            throw new HttpException(429, "Juda ko'p urinish. {$windowMin} daqiqadan so'ng qayta urinib ko'ring.");
        }
    }

    public static function clear(string $scope, string $identifier): void
    {
        Db::query('DELETE FROM login_attempts WHERE scope = ? AND identifier = ?', [$scope, $identifier]);
        if (random_int(1, 20) === 1) {
            Db::query('DELETE FROM login_attempts WHERE created_at < ?', [date('Y-m-d H:i:s', time() - 86400)]);
        }
    }
}
