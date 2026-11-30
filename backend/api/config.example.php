<?php
/**
 * FastFood API configuration.
 * Copy this file to config.php and fill in the real values.
 * config.php is ignored by git and blocked from web access by .htaccess.
 */
return [
    'env' => 'production',            // 'production' | 'development'
    'timezone' => 'Asia/Tashkent',

    // Public URL of the site (no trailing slash). Used for payment return URLs and Telegram links.
    'app_url' => 'https://example.uz',
    // Public URL of THIS API, only when the frontend lives elsewhere (e.g. Vercel). Empty = app_url + /api
    'api_url' => '',

    // Create tables + demo menu automatically on an empty database (otherwise import database/*.sql)
    'auto_install' => false,
    'demo_data' => false,
    // Behind a reverse proxy / CDN (Cloudflare, Vercel): read client IP from X-Forwarded-For
    'trust_proxy' => false,

    'db' => [
        'driver' => 'mysql',          // 'mysql' or 'pgsql'
        'host' => 'localhost',
        'port' => 3306,
        'name' => 'fastfood',
        'user' => 'fastfood_user',
        'pass' => 'CHANGE_ME',
        'charset' => 'utf8mb4',
    ],

    // Extra origins allowed by CORS (only needed if the frontend lives on another domain).
    'cors_origins' => [],

    'auth' => [
        'user_token_ttl_days' => 60,
        'admin_token_ttl_hours' => 12,
        'max_login_attempts' => 5,     // per 15 minutes per phone/email
    ],

    'uploads' => [
        'max_size_mb' => 5,
        'driver' => 'file',           // 'file' (api/uploads/) or 'db' (stored in database, for serverless)
    ],

    // Telegram bot (Mini App + order notifications). Token from @BotFather.
    // After saving, open Admin panel -> Sozlamalar -> Telegram -> "Botni ulash".
    'telegram' => [
        'bot_token' => '',
    ],

    // Payment providers. Leave keys empty until you sign the contract —
    // empty keys = method is shown as unavailable, NO fake "paid" status is ever set.
    'payments' => [
        'click' => [
            'enabled' => false,
            'service_id' => '',
            'merchant_id' => '',
            'merchant_user_id' => '',
            'secret_key' => '',
        ],
        'payme' => [
            'enabled' => false,
            'merchant_id' => '',
            'key' => '',               // production key from merchant cabinet
            'test_mode' => false,      // true => checkout.test.paycom.uz
        ],
    ],
];
