<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Services\Telegram;

final class TelegramController
{
    /** Telegram -> us. Only accepts calls that carry our secret header. */
    public function webhook(Request $req): array
    {
        if (!Telegram::enabled() || !hash_equals(Telegram::webhookSecret(), (string)$req->header('X-Telegram-Bot-Api-Secret-Token'))) {
            throw HttpException::notFound();
        }
        try {
            Telegram::handleUpdate($req->json());
        } catch (\Throwable $e) {
            error_log('[telegram] update failed: ' . $e->getMessage());
        }
        return ['ok' => true]; // always 200, otherwise Telegram retries the same update
    }

    /** Public health check, protected by the webhook secret: /api/telegram/check?key=...&chat=... */
    public function check(Request $req): array
    {
        if (!Telegram::enabled() || !hash_equals(Telegram::webhookSecret(), (string)$req->query('key', ''))) {
            throw HttpException::notFound();
        }
        $chat = $req->query('chat');
        return Telegram::diagnose(is_string($chat) && preg_match('/^-?\d{3,20}$/', $chat) ? $chat : null);
    }

    /** Admin: connect webhook + menu button */
    public function setup(Request $req): array
    {
        return Telegram::setup();
    }

    public function status(Request $req): array
    {
        return ['enabled' => Telegram::enabled(), 'username' => Telegram::botUsername(), 'app_url' => Telegram::appUrl()];
    }
}
