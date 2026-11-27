<?php
declare(strict_types=1);

namespace App\Core;

final class Request
{
    public array $params = [];
    private ?array $json = null;

    public function __construct(
        public readonly string $method,
        public readonly string $path,
        public readonly array $query,
        private readonly string $rawBody,
        public readonly array $files,
        private readonly array $post,
    ) {
    }

    public static function capture(): self
    {
        $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        $path = rawurldecode($uri);

        // Strip the directory that contains index.php (e.g. /api) so routes are relative.
        $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/');
        if ($base !== '' && str_starts_with($path, $base)) {
            $path = substr($path, strlen($base));
        }
        if (str_starts_with($path, '/index.php')) {
            $path = substr($path, strlen('/index.php'));
        }
        // Fallback for hosts without mod_rewrite: index.php?route=/products
        if (isset($_GET['route']) && is_string($_GET['route'])) {
            $path = $_GET['route'];
        }
        $path = '/' . trim($path, '/');

        return new self($method, $path, $_GET, (string)file_get_contents('php://input'), $_FILES, $_POST);
    }

    public function json(): array
    {
        if ($this->json === null) {
            $this->json = [];
            $ctype = strtolower((string)($_SERVER['CONTENT_TYPE'] ?? ''));
            $isForm = str_contains($ctype, 'application/x-www-form-urlencoded') || str_contains($ctype, 'multipart/form-data');
            if ($isForm) {
                $this->json = $this->post;
            } elseif ($this->rawBody !== '') {
                $decoded = json_decode($this->rawBody, true);
                if (!is_array($decoded)) {
                    throw new HttpException(400, 'Noto\'g\'ri JSON');
                }
                $this->json = $decoded;
            } elseif ($this->post) {
                $this->json = $this->post;
            }
        }
        return $this->json;
    }

    public function raw(): string
    {
        return $this->rawBody;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->json()[$key] ?? $default;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        $v = $this->query[$key] ?? $default;
        return is_string($v) ? trim($v) : $v;
    }

    public function param(string $key): string
    {
        return (string)($this->params[$key] ?? '');
    }

    public function header(string $name): ?string
    {
        $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
        $v = $_SERVER[$key] ?? null;
        if ($v === null && strtolower($name) === 'authorization') {
            $v = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;
            if ($v === null && function_exists('apache_request_headers')) {
                foreach (apache_request_headers() as $k => $hv) {
                    if (strcasecmp($k, 'Authorization') === 0) {
                        $v = $hv;
                    }
                }
            }
        }
        return $v;
    }

    public function bearerToken(): ?string
    {
        $h = $this->header('Authorization');
        if ($h && preg_match('/^Bearer\s+([A-Za-z0-9]{20,128})$/', trim($h), $m)) {
            return $m[1];
        }
        $alt = $this->header('X-Auth-Token');
        if ($alt && preg_match('/^[A-Za-z0-9]{20,128}$/', $alt)) {
            return $alt;
        }
        return null;
    }

    public function ip(): string
    {
        if (Config::get('trust_proxy')) {
            $fwd = $_SERVER['HTTP_X_REAL_IP'] ?? $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '';
            $first = trim(explode(',', (string)$fwd)[0]);
            if ($first !== '' && filter_var($first, FILTER_VALIDATE_IP)) {
                return substr($first, 0, 45);
            }
        }
        return substr((string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
    }

    public function userAgent(): string
    {
        return mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255);
    }
}
