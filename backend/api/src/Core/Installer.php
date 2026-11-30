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
    /**
     * SQL files: api/database (shared-hosting package) or the repository's database/ folder.
     */
    private static function root(): string
    {
        foreach ([dirname(__DIR__, 2) . '/database', dirname(__DIR__, 4) . '/database'] as $dir) {
            if (is_file($dir . '/schema.sql')) {
                return $dir;
            }
        }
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
        $catalogVersion = (string)(Config::get('catalog_version') ?? '');
        $flag .= md5($catalogVersion) . self::MIGRATION;
        if (is_file($flag)) {
            return;
        }
        if (!self::isInstalled()) {
            self::install((bool)Config::get('demo_data', false), $seedVersion);
            if ($catalogVersion !== '') {
                Db::upsert('settings', ['key' => 'catalog_version', 'value' => $catalogVersion], 'key', ['value']);
            }
        } elseif ($seedVersion !== '' && self::storedSeedVersion() !== $seedVersion) {
            self::install((bool)Config::get('demo_data', false), $seedVersion, true);
        } elseif ($catalogVersion !== '' && self::storedSeedVersion('catalog_version') !== $catalogVersion) {
            self::syncCatalog($catalogVersion);
        }
        self::migrate();
        @touch($flag);
    }

    /** Shared hosting without auto-install: still apply additive migrations once per server */
    public static function ensureMigrated(): void
    {
        $flag = sys_get_temp_dir() . '/ff_migrated_' . md5((string)Config::get('db.host') . Config::get('db.name')) . self::MIGRATION;
        if (is_file($flag) || !self::isInstalled()) {
            return;
        }
        self::migrate();
        @touch($flag);
    }

    /** Bump when migrate() gains a step, so every server instance runs it once. */
    private const MIGRATION = 'm3';

    /**
     * Additive, idempotent schema changes for databases created by an older version.
     * Never drops or rewrites existing data.
     */
    public static function migrate(): void
    {
        $pdo = Db::pdo();
        if (Db::isPg()) {
            $pdo->exec("CREATE TABLE IF NOT EXISTS branches (
                id SERIAL PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                city VARCHAR(40) NOT NULL DEFAULT 'tashkent',
                address VARCHAR(255) NOT NULL DEFAULT '',
                phone VARCHAR(20) NOT NULL DEFAULT '',
                lat NUMERIC(10,7) NOT NULL,
                lng NUMERIC(10,7) NOT NULL,
                is_active SMALLINT NOT NULL DEFAULT 1,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
            )");
            $pdo->exec('ALTER TABLE orders ADD COLUMN IF NOT EXISTS branch_id INTEGER NULL,
                ADD COLUMN IF NOT EXISTS branch_name VARCHAR(100) NULL,
                ADD COLUMN IF NOT EXISTS branch_address VARCHAR(255) NULL,
                ADD COLUMN IF NOT EXISTS telegram_chat_id VARCHAR(32) NULL');
        } else {
            $pdo->exec("CREATE TABLE IF NOT EXISTS branches (
                id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(100) NOT NULL,
                city VARCHAR(40) NOT NULL DEFAULT 'tashkent',
                address VARCHAR(255) NOT NULL DEFAULT '',
                phone VARCHAR(20) NOT NULL DEFAULT '',
                lat DECIMAL(10,7) NOT NULL,
                lng DECIMAL(10,7) NOT NULL,
                is_active TINYINT(1) NOT NULL DEFAULT 1,
                sort_order INT NOT NULL DEFAULT 0,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");
            $have = array_column(Db::all(
                "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders'"
            ), 'COLUMN_NAME');
            foreach (['branch_id' => 'INT UNSIGNED NULL', 'branch_name' => 'VARCHAR(100) NULL', 'branch_address' => 'VARCHAR(255) NULL', 'telegram_chat_id' => 'VARCHAR(32) NULL'] as $col => $type) {
                if (!in_array($col, $have, true)) {
                    $pdo->exec("ALTER TABLE orders ADD COLUMN $col $type");
                }
            }
        }
        // the existing restaurant becomes the first branch
        if ((int)Db::value('SELECT COUNT(*) FROM branches') === 0) {
            Settings::reset();
            Db::insert('branches', [
                'name' => Settings::get('restaurant_name') ?: 'Appetit',
                'city' => 'tashkent',
                'address' => Settings::get('restaurant_address'),
                'phone' => Settings::get('restaurant_phone'),
                'lat' => Settings::float('restaurant_lat'),
                'lng' => Settings::float('restaurant_lng'),
                'is_active' => 1,
                'sort_order' => 0,
            ]);
        }
    }

    private static function storedSeedVersion(string $key = 'seed_version'): ?string
    {
        try {
            $v = Db::value("SELECT `value` FROM settings WHERE `key` = ?", [$key]);
            return $v === null ? null : (string)$v;
        } catch (\PDOException) {
            return null;
        }
    }

    /**
     * CATALOG_VERSION: replaces ONLY the menu (categories, products, options, banners) with the
     * bundled one. Customers, orders (they keep name/price snapshots), admins, promo codes and
     * settings stay untouched.
     */
    public static function syncCatalog(string $version): void
    {
        $pdo = Db::pdo();
        $pg = Db::isPg();
        $seed = (string)file_get_contents(self::root() . '/seed.sql');
        $a = strpos($seed, '-- @catalog-begin');
        $b = strpos($seed, '-- @catalog-end');
        if ($a === false || $b === false) {
            return;
        }
        $sql = substr($seed, $a, $b - $a);
        $pg ? $pdo->exec('SELECT pg_advisory_lock(7349022)') : $pdo->query("SELECT GET_LOCK('ff_catalog', 60)");
        try {
            if (self::storedSeedVersion('catalog_version') === $version) {
                return;
            }
            $pdo->beginTransaction();
            // remember links so products that keep their id stay connected
            $favs = Db::all('SELECT user_id, product_id, created_at FROM favorites');
            $links = Db::all('SELECT id, product_id FROM order_items WHERE product_id IS NOT NULL');
            $pdo->exec('UPDATE order_items SET product_id = NULL WHERE product_id IS NOT NULL');
            foreach (['favorites', 'banners', 'product_options', 'products', 'categories'] as $t) {
                $pdo->exec("DELETE FROM $t");
            }
            $pdo->exec($pg ? SqlDialect::toPg($sql) : $sql);
            if ($pg) {
                $pdo->exec(SqlDialect::pgResetSequences());
            }
            $exists = array_flip(array_map('intval', array_column(Db::all('SELECT id FROM products'), 'id')));
            foreach ($favs as $f) {
                if (isset($exists[(int)$f['product_id']])) {
                    Db::insertIgnore('favorites', ['user_id' => (int)$f['user_id'], 'product_id' => (int)$f['product_id'], 'created_at' => $f['created_at']]);
                }
            }
            foreach ($links as $l) {
                if (isset($exists[(int)$l['product_id']])) {
                    Db::query('UPDATE order_items SET product_id = ? WHERE id = ?', [(int)$l['product_id'], (int)$l['id']]);
                }
            }
            // brand name/about only if still the old demo defaults
            foreach (self::brandDefaults($seed) as $k => $v) {
                Db::query("UPDATE settings SET `value` = ? WHERE `key` = ? AND `value` IN ('FastFood', '')", [$v, $k]);
                Db::query("UPDATE settings SET `value` = ? WHERE `key` = ? AND `value` LIKE 'FastFood —%'", [$v, $k]);
            }
            Db::upsert('settings', ['key' => 'catalog_version', 'value' => $version], 'key', ['value']);
            $pdo->commit();
            Settings::reset();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        } finally {
            $pg ? $pdo->exec('SELECT pg_advisory_unlock(7349022)') : $pdo->query("SELECT RELEASE_LOCK('ff_catalog')");
        }
    }

    private static function brandDefaults(string $seed): array
    {
        $out = [];
        foreach (['restaurant_name', 'restaurant_about'] as $k) {
            if (preg_match("/\\('$k', '((?:[^']|'')*)'\\)/", $seed, $m)) {
                $out[$k] = str_replace("''", "'", $m[1]);
            }
        }
        return $out;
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
