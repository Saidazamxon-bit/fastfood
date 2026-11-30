<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Builds configuration from environment variables (Vercel, Docker, etc.).
 * Used when config.php does not exist.
 *   Database: DATABASE_URL_UNPOOLED / POSTGRES_URL_NON_POOLING / DATABASE_URL / POSTGRES_URL / MYSQL_URL
 *             or DB_DRIVER, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASS
 */
final class EnvConfig
{
    private static function env(string ...$names): ?string
    {
        foreach ($names as $n) {
            $v = getenv($n);
            if ($v !== false && $v !== '') {
                return $v;
            }
        }
        return null;
    }

    public static function build(): ?array
    {
        $url = self::env('DATABASE_URL_UNPOOLED', 'POSTGRES_URL_NON_POOLING', 'DATABASE_URL', 'POSTGRES_URL', 'MYSQL_URL');
        if ($url) {
            $u = parse_url($url);
            if (!$u || empty($u['host'])) {
                return null;
            }
            parse_str($u['query'] ?? '', $q);
            $scheme = strtolower($u['scheme'] ?? 'postgres');
            $pg = str_starts_with($scheme, 'postgres');
            $db = [
                'driver' => $pg ? 'pgsql' : 'mysql',
                'host' => $u['host'],
                'port' => (int)($u['port'] ?? ($pg ? 5432 : 3306)),
                'name' => ltrim($u['path'] ?? '', '/'),
                'user' => urldecode($u['user'] ?? ''),
                'pass' => urldecode($u['pass'] ?? ''),
                'sslmode' => $q['sslmode'] ?? 'require',
                'charset' => 'utf8mb4',
            ];
        } elseif (self::env('DB_HOST')) {
            $db = [
                'driver' => self::env('DB_DRIVER') ?? 'mysql',
                'host' => self::env('DB_HOST'),
                'port' => (int)(self::env('DB_PORT') ?? 0) ?: null,
                'name' => self::env('DB_NAME') ?? 'fastfood',
                'user' => self::env('DB_USER') ?? '',
                'pass' => self::env('DB_PASS') ?? '',
                'sslmode' => self::env('DB_SSLMODE') ?? 'prefer',
                'charset' => 'utf8mb4',
            ];
        } else {
            return null;
        }

        $appUrl = self::env('APP_URL');
        if (!$appUrl && ($host = self::env('VERCEL_PROJECT_PRODUCTION_URL'))) {
            $appUrl = 'https://' . $host;
        }

        return [
            'env' => self::env('APP_ENV') ?? 'production',
            'timezone' => self::env('APP_TIMEZONE') ?? 'Asia/Tashkent',
            'app_url' => $appUrl ?? '',
            'api_url' => self::env('API_URL') ?? '',
            'db' => $db,
            'cors_origins' => array_filter(explode(',', self::env('CORS_ORIGINS') ?? '')),
            'trust_proxy' => true,
            'auto_install' => self::env('AUTO_INSTALL') !== '0',
            'demo_data' => self::env('DEMO_DATA') === '1',
            'seed_version' => self::env('SEED_VERSION'),
            'catalog_version' => self::env('CATALOG_VERSION'),
            'auth' => ['user_token_ttl_days' => 60, 'admin_token_ttl_hours' => 12, 'max_login_attempts' => 5],
            'uploads' => ['max_size_mb' => 4, 'driver' => self::env('UPLOAD_DRIVER') ?? 'db'],
            'telegram' => [
                'bot_token' => self::env('TELEGRAM_BOT_TOKEN') ?? '',
                'api_base' => self::env('TELEGRAM_API_BASE') ?? '',
            ],
            'payments' => [
                'click' => [
                    'enabled' => self::env('CLICK_SERVICE_ID') !== null,
                    'service_id' => self::env('CLICK_SERVICE_ID') ?? '',
                    'merchant_id' => self::env('CLICK_MERCHANT_ID') ?? '',
                    'merchant_user_id' => self::env('CLICK_MERCHANT_USER_ID') ?? '',
                    'secret_key' => self::env('CLICK_SECRET_KEY') ?? '',
                ],
                'payme' => [
                    'enabled' => self::env('PAYME_MERCHANT_ID') !== null,
                    'merchant_id' => self::env('PAYME_MERCHANT_ID') ?? '',
                    'key' => self::env('PAYME_KEY') ?? '',
                    'test_mode' => self::env('PAYME_TEST_MODE') === '1',
                ],
            ],
        ];
    }
}
