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

    /**
     * SEED_VERSION (optional): when it differs from the version stored in the database,
     * the database is reset ONCE to the bundled demo data. Change it only on purpose —
     * all orders, customers and edits are deleted.
     */
    public static function ensure(): void
    {
        $seedVersion = (string)(Config::get('seed_version') ?? '');
        $flag = sys_get_temp_dir() . '/ff_installed_' . md5((string)Config::get('db.host') . Config::get('db.name') . $seedVersion);
        if (is_file($flag)) {
            return;
        }
        if (!self::isInstalled()) {
            self::install((bool)Config::get('demo_data', false), $seedVersion);
        } elseif ($seedVersion !== '' && self::storedSeedVersion() !== $seedVersion) {
            self::install((bool)Config::get('demo_data', false), $seedVersion, true);
        }
        @touch($flag);
    }

    private static function storedSeedVersion(): ?string
    {
        try {
            $v = Db::value("SELECT `value` FROM settings WHERE `key` = 'seed_version'");
            return $v === null ? null : (string)$v;
        } catch (\PDOException) {
            return null;
        }
    }

    public static function install(bool $withDemoOrders, string $seedVersion = '', bool $reset = false): void
    {
        $pdo = Db::pdo();
        $pg = Db::isPg();
        if ($pg) {
            $pdo->exec('SELECT pg_advisory_lock(7349021)');
        } else {
            $pdo->query("SELECT GET_LOCK('ff_install', 60)");
        }
        try {
            if (self::isInstalled() && (!$reset || self::storedSeedVersion() === $seedVersion)) {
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
            if ($seedVersion !== '') {
                Db::upsert('settings', ['key' => 'seed_version', 'value' => $seedVersion], 'key', ['value']);
            }
            Settings::reset();
        } finally {
            if ($pg) {
                $pdo->exec('SELECT pg_advisory_unlock(7349021)');
            } else {
                $pdo->query("SELECT RELEASE_LOCK('ff_install')");
            }
        }
    }
}
