<?php
declare(strict_types=1);

namespace App\Core;

use PDO;
use PDOStatement;

final class Db
{
    private static ?PDO $pdo = null;

    /** 'mysql' (shared hosting) or 'pgsql' (Vercel + Neon/Supabase) */
    public static function driver(): string
    {
        return Config::get('db.driver', 'mysql') === 'pgsql' ? 'pgsql' : 'mysql';
    }

    public static function isPg(): bool
    {
        return self::driver() === 'pgsql';
    }

    public static function pdo(): PDO
    {
        if (self::$pdo === null) {
            $c = Config::get('db');
            $opts = [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_STRINGIFY_FETCHES => false,
            ];
            if (self::isPg()) {
                $dsn = sprintf('pgsql:host=%s;port=%d;dbname=%s;sslmode=%s', $c['host'], (int)($c['port'] ?? 5432), $c['name'], $c['sslmode'] ?? 'prefer');
                self::$pdo = new PDO($dsn, $c['user'], $c['pass'], $opts);
                self::$pdo->exec("SET TIME ZONE '" . str_replace("'", '', date_default_timezone_get()) . "'");
            } else {
                $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $c['host'], (int)($c['port'] ?? 3306), $c['name'], $c['charset'] ?? 'utf8mb4');
                self::$pdo = new PDO($dsn, $c['user'], $c['pass'], $opts);
                $offset = (new \DateTime())->format('P');
                self::$pdo->exec("SET time_zone = '{$offset}'");
            }
        }
        return self::$pdo;
    }

    /** Small dialect bridge: queries are written for MySQL and adapted for PostgreSQL here. */
    private static function adapt(string $sql): string
    {
        if (!self::isPg()) {
            return $sql;
        }
        $sql = str_replace('`', '"', $sql);
        return (string)preg_replace('/\bLIKE\b/', 'ILIKE', $sql); // MySQL collation is case-insensitive
    }

    /** Year-month bucket expression, e.g. 2026-11 */
    public static function monthExpr(string $col): string
    {
        return self::isPg() ? "to_char($col, 'YYYY-MM')" : "DATE_FORMAT($col, '%Y-%m')";
    }

    /** INSERT that silently skips duplicates of a unique key */
    public static function insertIgnore(string $table, array $data): void
    {
        $cols = array_keys($data);
        $sql = sprintf(
            '%s INTO `%s` (%s) VALUES (%s)%s',
            self::isPg() ? 'INSERT' : 'INSERT IGNORE',
            $table,
            implode(', ', array_map(fn($c) => "`$c`", $cols)),
            implode(', ', array_map(fn($c) => ":$c", $cols)),
            self::isPg() ? ' ON CONFLICT DO NOTHING' : ''
        );
        self::query($sql, $data);
    }

    /** INSERT or UPDATE by primary/unique key */
    public static function upsert(string $table, array $data, string $key, array $updateCols): void
    {
        $cols = array_keys($data);
        $sql = sprintf(
            'INSERT INTO `%s` (%s) VALUES (%s) ',
            $table,
            implode(', ', array_map(fn($c) => "`$c`", $cols)),
            implode(', ', array_map(fn($c) => ":$c", $cols))
        );
        if (self::isPg()) {
            $sql .= "ON CONFLICT (`$key`) DO UPDATE SET " . implode(', ', array_map(fn($c) => "`$c` = EXCLUDED.`$c`", $updateCols));
        } else {
            $sql .= 'ON DUPLICATE KEY UPDATE ' . implode(', ', array_map(fn($c) => "`$c` = VALUES(`$c`)", $updateCols));
        }
        self::query($sql, $data);
    }

    public static function query(string $sql, array $params = []): PDOStatement
    {
        $stmt = self::pdo()->prepare(self::adapt($sql));
        foreach ($params as $k => $v) {
            $name = is_int($k) ? $k + 1 : (str_starts_with($k, ':') ? $k : ':' . $k);
            $type = match (true) {
                is_int($v) => PDO::PARAM_INT,
                is_bool($v) => PDO::PARAM_BOOL,
                $v === null => PDO::PARAM_NULL,
                default => PDO::PARAM_STR,
            };
            $stmt->bindValue($name, $v, $type);
        }
        $stmt->execute();
        return $stmt;
    }

    public static function one(string $sql, array $params = []): ?array
    {
        $row = self::query($sql, $params)->fetch();
        return $row === false ? null : $row;
    }

    public static function all(string $sql, array $params = []): array
    {
        return self::query($sql, $params)->fetchAll();
    }

    public static function value(string $sql, array $params = []): mixed
    {
        $v = self::query($sql, $params)->fetchColumn();
        return $v === false ? null : $v;
    }

    public static function insert(string $table, array $data): int
    {
        $cols = array_keys($data);
        $sql = sprintf(
            'INSERT INTO `%s` (%s) VALUES (%s)',
            $table,
            implode(', ', array_map(fn($c) => "`$c`", $cols)),
            implode(', ', array_map(fn($c) => ":$c", $cols))
        );
        if (self::isPg()) {
            return (int)self::query($sql . ' RETURNING id', $data)->fetchColumn();
        }
        self::query($sql, $data);
        return (int)self::pdo()->lastInsertId();
    }

    public static function update(string $table, array $data, string $where, array $whereParams = []): int
    {
        if (!$data) {
            return 0;
        }
        $set = implode(', ', array_map(fn($c) => "`$c` = :set_$c", array_keys($data)));
        $params = [];
        foreach ($data as $k => $v) {
            $params["set_$k"] = $v;
        }
        return self::query("UPDATE `$table` SET $set WHERE $where", $params + $whereParams)->rowCount();
    }

    public static function transaction(callable $fn): mixed
    {
        $pdo = self::pdo();
        $pdo->beginTransaction();
        try {
            $result = $fn();
            $pdo->commit();
            return $result;
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }
    }
}
