<?php
declare(strict_types=1);

namespace App\Payments;

use App\Core\Config;
use App\Core\HttpException;

final class PaymentGateway
{
    /** A provider is available only when enabled AND all credentials are filled in. */
    public static function isAvailable(string $provider): bool
    {
        $c = Config::get("payments.$provider", []);
        if (empty($c['enabled'])) {
            return false;
        }
        $required = match ($provider) {
            'click' => ['service_id', 'merchant_id', 'secret_key'],
            'payme' => ['merchant_id', 'key'],
            default => ['__none__'],
        };
        foreach ($required as $k) {
            if (empty($c[$k])) {
                return false;
            }
        }
        return true;
    }

    public static function returnUrl(array $order): string
    {
        return rtrim((string)Config::get('app_url'), '/') . '/order/' . $order['code'] . '?token=' . $order['access_token'];
    }

    public static function paymentUrl(array $order): string
    {
        $provider = $order['payment_method'];
        if (!self::isAvailable($provider)) {
            throw HttpException::unprocessable('To\'lov tizimi ulanmagan', [], 'payment_unavailable');
        }
        return match ($provider) {
            'click' => ClickProvider::checkoutUrl($order),
            'payme' => PaymeProvider::checkoutUrl($order),
            default => throw HttpException::unprocessable('Bu buyurtma onlayn to\'lov uchun emas'),
        };
    }
}
