<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Creates tables and demo data on an empty database.
 * Used on serverless hosting (Vercel) where there is no phpMyAdmin step.
 * Enabled only when config 'auto_install' is true.
 */
final class Installer
{
    private static function root(): string
    {
        return dirname(__DIR__, 4) . '/database';
    }

    public static function isInstalled(): bool
    {
        try {
            Db::pdo()->query('SELECT 1 FROM settings LIMIT 1');
            return true;
        } catch (\PDOException) {
            return false;
        }
    }

    public static function ensure(): void
    {
        $flag = sys_get_temp_dir() . '/ff_installed_' . md5((string)Config::get('db.host') . Config::get('db.name'));
        if (is_file($flag)) {
            return;
        }
        if (!self::isInstalled()) {
            self::install((bool)Config::get('demo_data', false));
        }
        @touch($flag);
    }

    public static function install(bool $withDemoOrders): void
    {
        $pdo = Db::pdo();
        $pg = Db::isPg();
        if ($pg) {
            $pdo->exec('SELECT pg_advisory_lock(7349021)');
        } else {
            $pdo->query("SELECT GET_LOCK('ff_install', 60)");
        }
        try {
            if (self::isInstalled()) {
                return; // another request finished first
            }
            $dir = self::root();
            $schema = file_get_contents($pg ? "$dir/pgsql/schema.sql" : "$dir/schema.sql");
            $seed = file_get_contents("$dir/seed.sql");
            $pdo->exec($schema);
            $pdo->exec($pg ? SqlDialect::toPg($seed) : $seed);
            if ($withDemoOrders && is_file("$dir/demo_orders.sql")) {
                $demo = file_get_contents("$dir/demo_orders.sql");
                $pdo->exec($pg ? SqlDialect::toPg($demo) : $demo);
            }
            if ($pg) {
                $pdo->exec(SqlDialect::pgResetSequences());
            }
        } finally {
            if ($pg) {
                $pdo->exec('SELECT pg_advisory_unlock(7349021)');
            } else {
                $pdo->query("SELECT RELEASE_LOCK('ff_install')");
            }
        }
    }
}
