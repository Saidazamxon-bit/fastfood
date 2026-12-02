<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Config;
use App\Core\Db;
use App\Core\Settings;

/**
 * Telegram bot: Mini App entry point + order notifications.
 * Works over a webhook, so it runs on any PHP hosting (no long-running process).
 * Every call is best effort: a Telegram outage never breaks ordering.
 */
final class Telegram
{
    private const STATUS_TEXT = [
        'new' => ['🧾', 'Buyurtmangiz qabul qilindi'],
        'preparing' => ['👨‍🍳', 'Buyurtmangiz tayyorlanmoqda'],
        'handed_to_courier' => ['📦', 'Buyurtma kuryerga berildi'],
        'on_the_way' => ['🛵', "Kuryer yo'lda"],
        'delivered' => ['✅', 'Buyurtma yetkazildi. Yoqimli ishtaha!'],
        'cancelled' => ['❌', 'Buyurtma bekor qilindi'],
    ];
    private const PICKUP_READY = ['✅', 'Buyurtma berildi. Yoqimli ishtaha!'];
    private const PAYMENT_LABEL = ['cash' => 'Naqd pul', 'card_courier' => 'Karta (kuryerga)', 'click' => 'Click', 'payme' => 'Payme'];

    public static function token(): string
    {
        return trim((string)(Config::get('telegram.bot_token') ?? ''));
    }

    public static function enabled(): bool
    {
        return (bool)preg_match('/^\d+:[A-Za-z0-9_-]{30,}$/', self::token());
    }

    /** Secret Telegram must echo in the X-Telegram-Bot-Api-Secret-Token header */
    public static function webhookSecret(): string
    {
        return substr(hash_hmac('sha256', 'appetit-webhook', self::token()), 0, 40);
    }

    public static function appUrl(): string
    {
        return rtrim((string)(Config::get('app_url') ?? ''), '/');
    }

    /** Public URL of this API. Differs from app_url when the frontend is hosted elsewhere (e.g. Vercel). */
    public static function apiUrl(): string
    {
        $api = rtrim((string)(Config::get('api_url') ?? ''), '/');
        return $api !== '' ? $api : self::appUrl() . '/api';
    }

    public static function botUsername(): string
    {
        return self::enabled() ? Settings::get('telegram_bot_username') : '';
    }

    /** Last Telegram API failure (shown by the diagnostics page) */
    public static string $lastError = '';

    public static function api(string $method, array $params = [], int $timeout = 10): ?array
    {
        self::$lastError = '';
        if (!self::enabled()) {
            self::$lastError = 'bot token is not configured';
            return null;
        }
        $base = rtrim((string)(Config::get('telegram.api_base') ?: 'https://api.telegram.org'), '/');
        $url = $base . '/bot' . self::token() . '/' . $method;
        $body = json_encode($params, JSON_UNESCAPED_UNICODE);
        try {
            if (function_exists('curl_init')) {
                $ch = curl_init($url);
                curl_setopt_array($ch, [
                    CURLOPT_POST => true,
                    CURLOPT_POSTFIELDS => $body,
                    CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_CONNECTTIMEOUT => 8,
                    CURLOPT_TIMEOUT => $timeout,
                    // many shared hosts have broken IPv6 routes to Telegram
                    CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4,
                ]);
                $res = curl_exec($ch);
                if ($res === false) {
                    self::$lastError = 'curl: ' . curl_error($ch);
                }
                curl_close($ch);
            } else {
                $res = @file_get_contents($url, false, stream_context_create(['http' => [
                    'method' => 'POST', 'header' => "Content-Type: application/json\r\n", 'content' => $body, 'timeout' => $timeout, 'ignore_errors' => true,
                ]]));
                if ($res === false) {
                    self::$lastError = 'http: ' . (error_get_last()['message'] ?? 'request failed') . (ini_get('allow_url_fopen') ? '' : ' (allow_url_fopen is off, curl is missing)');
                }
            }
            $j = is_string($res) ? json_decode($res, true) : null;
            if (!is_array($j) || empty($j['ok'])) {
                if (self::$lastError === '') {
                    self::$lastError = is_array($j) ? (string)($j['description'] ?? 'error') : 'no response';
                }
                error_log('[telegram] ' . $method . ' failed: ' . self::$lastError);
                return null;
            }
            return $j;
        } catch (\Throwable $e) {
            self::$lastError = $e->getMessage();
            error_log('[telegram] ' . $method . ' error: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Health report for /api/telegram/check?key=... — everything needed to see why the bot is silent.
     * Optional &chat=<id> sends a test message.
     */
    public static function diagnose(?string $chat = null): array
    {
        $r = [
            'php' => PHP_VERSION,
            'php_ok' => version_compare(PHP_VERSION, '8.2.0', '>='),
            'curl' => function_exists('curl_init'),
            'allow_url_fopen' => (bool)ini_get('allow_url_fopen'),
            'app_url' => self::appUrl(),
            'webhook_url' => self::apiUrl() . '/telegram/webhook',
            'token_configured' => self::enabled(),
        ];
        try {
            Db::value('SELECT 1');
            $r['database'] = 'ok';
            $r['orders'] = (int)Db::value('SELECT COUNT(*) FROM orders');
            $r['admin_chats'] = self::adminChats();
        } catch (\Throwable $e) {
            $r['database'] = 'ERROR: ' . $e->getMessage();
        }
        if (!self::enabled()) {
            $r['verdict'] = "config.php: telegram.bot_token bo'sh yoki noto'g'ri";
            return $r;
        }
        $me = self::api('getMe');
        $r['telegram_reachable'] = $me !== null;
        $r['bot'] = $me ? '@' . ($me['result']['username'] ?? '?') : null;
        $r['telegram_error'] = $me ? null : self::$lastError;
        $info = self::api('getWebhookInfo');
        if ($info) {
            $w = $info['result'];
            $r['webhook_registered'] = $w['url'] ?? '';
            $r['webhook_matches'] = ($w['url'] ?? '') === $r['webhook_url'];
            $r['webhook_pending'] = $w['pending_update_count'] ?? 0;
            $r['webhook_last_error'] = $w['last_error_message'] ?? null;
        }
        if ($chat !== null && $chat !== '' && $me) {
            $ok = self::api('sendMessage', ['chat_id' => $chat, 'text' => '✅ Appetit bot: test xabari. Server Telegramga ulana oladi.']);
            $r['test_message'] = $ok ? 'sent' : 'FAILED: ' . self::$lastError;
        }
        $r['verdict'] = match (true) {
            !$r['php_ok'] => 'PHP versiyasini 8.2+ qiling',
            !$r['curl'] && !$r['allow_url_fopen'] => "PHP'da curl kengaytmasini yoqing",
            str_starts_with((string)$r['database'], 'ERROR') => "config.php dagi baza ma'lumotlari xato",
            !$r['telegram_reachable'] => 'Hosting Telegramga ulana olmayapti: ' . $r['telegram_error'],
            empty($r['webhook_matches']) => "Webhook boshqa manzilga ulangan — admin panelda 'Botni ulash' ni bosing",
            !empty($r['webhook_last_error']) => 'Telegram webhookka yetolmayapti: ' . $r['webhook_last_error'],
            default => "Hammasi joyida. Botga /start yozing.",
        };
        return $r;
    }

    public static function send(int|string $chatId, string $html, ?array $buttons = null): void
    {
        $p = ['chat_id' => $chatId, 'text' => $html, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true];
        if ($buttons) {
            $p['reply_markup'] = ['inline_keyboard' => $buttons];
        }
        self::api('sendMessage', $p);
    }

    private static function e(?string $s): string
    {
        return htmlspecialchars((string)$s, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }

    private static function money(int $n): string
    {
        return number_format($n, 0, '', ' ') . " so'm";
    }

    /** Telegram Mini App launch data -> user (null if forged or older than a day) */
    public static function verifyInitData(string $initData): ?array
    {
        if (!self::enabled() || $initData === '') {
            return null;
        }
        parse_str($initData, $data);
        $hash = (string)($data['hash'] ?? '');
        unset($data['hash']);
        if ($hash === '') {
            return null;
        }
        ksort($data);
        $check = implode("\n", array_map(static fn($k, $v) => "$k=$v", array_keys($data), $data));
        $secret = hash_hmac('sha256', self::token(), 'WebAppData', true);
        if (!hash_equals(hash_hmac('sha256', $check, $secret), $hash)) {
            return null;
        }
        if ((int)($data['auth_date'] ?? 0) < time() - 86400) {
            return null;
        }
        $user = json_decode((string)($data['user'] ?? ''), true);
        return is_array($user) && isset($user['id']) ? $user : null;
    }

    /** @return string[] */
    public static function adminChats(): array
    {
        return array_values(array_filter(array_map('trim', explode(',', Settings::get('telegram_admin_chats'))), static fn($v) => preg_match('/^-?\d+$/', $v)));
    }

    private static function orderLink(array $o): string
    {
        return self::appUrl() . '/order/' . $o['code'] . '?token=' . $o['access_token'];
    }

    // ---------------------------------------------------------------- notifications

    public static function notifyNewOrder(array $o): void
    {
        if (!self::enabled()) {
            return;
        }
        $chats = self::adminChats();
        if ($chats) {
            $items = Db::all('SELECT product_name, quantity, line_total FROM order_items WHERE order_id = ? ORDER BY id', [$o['id']]);
            $lines = ['🆕 <b>Yangi buyurtma #' . self::e($o['code']) . '</b>', ''];
            $lines[] = '👤 ' . self::e($o['customer_name']) . ', ' . self::e($o['customer_phone']);
            if ($o['order_type'] === 'delivery') {
                $lines[] = '🛵 ' . self::e($o['address']) . ($o['address_details'] ? ' (' . self::e($o['address_details']) . ')' : '');
                if ($o['lat'] && $o['lng']) {
                    $lines[] = '📍 <a href="https://yandex.uz/maps/?pt=' . $o['lng'] . ',' . $o['lat'] . '&z=17&l=map">Xaritada</a>';
                }
            } else {
                $lines[] = "🏪 Olib ketish";
            }
            if (!empty($o['branch_name'])) {
                $lines[] = '🏬 Filial: ' . self::e($o['branch_name']);
            }
            $lines[] = '';
            foreach ($items as $it) {
                $lines[] = '• ' . (int)$it['quantity'] . ' × ' . self::e($it['product_name']) . ' — ' . self::money((int)$it['line_total']);
            }
            $lines[] = '';
            if ((int)$o['delivery_fee'] > 0) {
                $lines[] = 'Yetkazib berish: ' . self::money((int)$o['delivery_fee']);
            }
            $lines[] = '💰 <b>Jami: ' . self::money((int)$o['total']) . '</b> · ' . self::e(self::PAYMENT_LABEL[$o['payment_method']] ?? $o['payment_method']);
            if ($o['comment']) {
                $lines[] = '💬 ' . self::e($o['comment']);
            }
            $btn = self::appUrl() ? [[['text' => 'Admin panelda ochish', 'url' => self::appUrl() . '/admin/orders']]] : null;
            foreach ($chats as $chat) {
                self::send($chat, implode("\n", $lines), $btn);
            }
        }
        self::notifyCustomer($o);
    }

    public static function notifyCustomer(array $o): void
    {
        if (!self::enabled() || empty($o['telegram_chat_id']) || Settings::get('telegram_notify_customers') === '0') {
            return;
        }
        [$icon, $text] = $o['status'] === 'delivered' && $o['order_type'] === 'pickup' ? self::PICKUP_READY : (self::STATUS_TEXT[$o['status']] ?? ['ℹ️', $o['status']]);
        $msg = $icon . ' <b>' . self::e($text) . '</b>' . "\nBuyurtma #" . self::e($o['code']) . ' · ' . self::money((int)$o['total']);
        if ($o['status'] === 'cancelled' && !empty($o['cancel_reason'])) {
            $msg .= "\nSabab: " . self::e($o['cancel_reason']);
        }
        $btn = self::appUrl() ? [[['text' => 'Buyurtmani kuzatish', 'web_app' => ['url' => self::orderLink($o)]]]] : null;
        self::send($o['telegram_chat_id'], $msg, $btn);
    }

    // ---------------------------------------------------------------- bot setup & updates

    /** Registers webhook, menu button and commands. Called from the admin panel. */
    public static function setup(): array
    {
        if (!self::enabled()) {
            return ['ok' => false, 'error' => 'TELEGRAM_BOT_TOKEN sozlanmagan'];
        }
        $app = self::appUrl();
        $api = self::apiUrl();
        if (!str_starts_with($app, 'https://') || !str_starts_with($api, 'https://')) {
            return ['ok' => false, 'error' => "app_url va api_url https:// bilan boshlanishi kerak (Telegram faqat HTTPS bilan ishlaydi)"];
        }
        $me = self::api('getMe');
        if (!$me) {
            return ['ok' => false, 'error' => "Bot tokeni noto'g'ri yoki Telegram javob bermadi"];
        }
        $username = (string)($me['result']['username'] ?? '');
        Db::upsert('settings', ['key' => 'telegram_bot_username', 'value' => $username], 'key', ['value']);
        Settings::reset();

        $hook = self::api('setWebhook', [
            'url' => $api . '/telegram/webhook',
            'secret_token' => self::webhookSecret(),
            'allowed_updates' => ['message'],
            'drop_pending_updates' => true,
        ]);
        $name = Settings::get('restaurant_name') ?: 'Appetit';
        self::api('setChatMenuButton', ['menu_button' => ['type' => 'web_app', 'text' => 'Menyu', 'web_app' => ['url' => $app . '/']]]);
        self::api('setMyCommands', ['commands' => [
            ['command' => 'start', 'description' => 'Buyurtma berish'],
            ['command' => 'id', 'description' => 'Chat ID (admin xabarlari uchun)'],
        ]]);
        self::api('setMyDescription', ['description' => "$name — tez yetkazib berish. Menyuni oching va bir necha bosishda buyurtma bering."]);
        return ['ok' => (bool)$hook, 'username' => $username, 'webhook' => $api . '/telegram/webhook', 'error' => $hook ? null : "Webhookni o'rnatib bo'lmadi"];
    }

    public static function handleUpdate(array $u): void
    {
        $m = $u['message'] ?? null;
        if (!is_array($m) || !isset($m['chat']['id'])) {
            return;
        }
        $chat = $m['chat']['id'];
        $text = trim((string)($m['text'] ?? ''));
        $app = self::appUrl();
        $name = Settings::get('restaurant_name') ?: 'Appetit';

        if (preg_match('~^/id(@\w+)?$~', $text)) {
            self::send($chat, "Chat ID: <code>$chat</code>\n\nYangi buyurtmalar haqida xabar olish uchun shu raqamni admin panel → Sozlamalar → Telegram bo'limiga kiriting.");
            return;
        }

        // /start o_<CODE>_<token prefix>: follow a web order in Telegram
        if (preg_match('~^/start o_([A-Z0-9]{4,12})_([a-f0-9]{8,32})$~', $text, $mm)) {
            $o = Db::one('SELECT * FROM orders WHERE code = ?', [$mm[1]]);
            if ($o && str_starts_with((string)$o['access_token'], $mm[2])) {
                Db::update('orders', ['telegram_chat_id' => (string)$chat], 'id = :id', ['id' => (int)$o['id']]);
                $o['telegram_chat_id'] = (string)$chat;
                self::send($chat, '🔔 Buyurtma #' . self::e($o['code']) . " holati shu yerga yuboriladi.");
                self::notifyCustomer($o);
            } else {
                self::send($chat, 'Buyurtma topilmadi.');
            }
            return;
        }

        $first = self::e((string)($m['from']['first_name'] ?? ''));
        self::send(
            $chat,
            "Assalomu alaykum" . ($first ? ", $first" : '') . "! 👋\n\n<b>" . self::e($name) . "</b> — menyuni oching, taom tanlang va bir necha bosishda buyurtma bering. Buyurtma holati shu chatga keladi.",
            $app ? [[['text' => '🍔 Menyuni ochish', 'web_app' => ['url' => $app . '/']]]] : null
        );
    }
}
