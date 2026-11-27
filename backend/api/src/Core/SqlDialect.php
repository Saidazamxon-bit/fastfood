<?php
declare(strict_types=1);

namespace App\Core;

/** Converts the project's MySQL seed/demo SQL files into PostgreSQL. */
final class SqlDialect
{
    public const TABLES = ['admins', 'users', 'auth_tokens', 'login_attempts', 'categories', 'products', 'product_options',
        'banners', 'promo_codes', 'addresses', 'orders', 'order_items', 'order_status_history', 'bonus_transactions', 'payments', 'media'];

    public static function toPg(string $sql): string
    {
        $sql = preg_replace('/^SET NAMES .*;$/m', '', $sql);
        $sql = str_replace('`', '"', $sql);
        // "SELECT 'size' type, 0 price" -> explicit AS aliases
        $sql = preg_replace("/('(?:[^']|'')*'|-?\\d+) (type|name|price|is_default|sort_order)(?=,| UNION|\\s*$)/m", '$1 AS $2', $sql);
        // MySQL allows JOIN without ON
        $sql = preg_replace('/\\) o\\s*\\nWHERE/', ") o ON TRUE\nWHERE", $sql);
        // INTERVAL 5 MINUTE -> INTERVAL '5 minute'
        $sql = preg_replace('/INTERVAL (\\d+) (MINUTE|HOUR|DAY)/', "INTERVAL '\$1 \$2'", $sql);
        // session variable holding the last order id
        $sql = preg_replace('/^SET @o = LAST_INSERT_ID\\(\\);$/m', '', $sql);
        $sql = str_replace('@o', "currval(pg_get_serial_sequence('orders','id'))", $sql);
        // UPDATE ... JOIN ... SET
        $sql = str_replace(
            'UPDATE order_items oi JOIN products p ON p.id = oi.product_id SET oi.product_image = p.image WHERE oi.product_image IS NULL;',
            'UPDATE order_items oi SET product_image = p.image FROM products p WHERE p.id = oi.product_id AND oi.product_image IS NULL;',
            $sql
        );
        return $sql;
    }

    public static function pgResetSequences(): string
    {
        return implode("\n", array_map(
            static fn($t) => "SELECT setval(pg_get_serial_sequence('$t','id'), COALESCE((SELECT MAX(id) FROM $t), 0) + 1, false);",
            self::TABLES
        ));
    }
}
