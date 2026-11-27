<?php
declare(strict_types=1);

namespace App\Core;

final class Router
{
    /** @var array<int, array{method:string, regex:string, keys:array, handler:callable|array, middleware:array}> */
    private array $routes = [];
    private array $groupMiddleware = [];
    private string $prefix = '';

    public function group(string $prefix, array $middleware, callable $fn): void
    {
        $prevPrefix = $this->prefix;
        $prevMw = $this->groupMiddleware;
        $this->prefix .= $prefix;
        $this->groupMiddleware = array_merge($this->groupMiddleware, $middleware);
        $fn($this);
        $this->prefix = $prevPrefix;
        $this->groupMiddleware = $prevMw;
    }

    public function add(string $method, string $pattern, callable|array $handler, array $middleware = []): void
    {
        $pattern = $this->prefix . $pattern;
        $keys = [];
        $regex = preg_replace_callback('#\{(\w+)\}#', function ($m) use (&$keys) {
            $keys[] = $m[1];
            return '([^/]+)';
        }, $pattern);
        $this->routes[] = [
            'method' => $method,
            'regex' => '#^' . $regex . '$#',
            'keys' => $keys,
            'handler' => $handler,
            'middleware' => array_merge($this->groupMiddleware, $middleware),
        ];
    }

    public function get(string $p, callable|array $h, array $mw = []): void { $this->add('GET', $p, $h, $mw); }
    public function post(string $p, callable|array $h, array $mw = []): void { $this->add('POST', $p, $h, $mw); }
    public function put(string $p, callable|array $h, array $mw = []): void { $this->add('PUT', $p, $h, $mw); }
    public function patch(string $p, callable|array $h, array $mw = []): void { $this->add('PATCH', $p, $h, $mw); }
    public function delete(string $p, callable|array $h, array $mw = []): void { $this->add('DELETE', $p, $h, $mw); }

    public function dispatch(Request $req): void
    {
        $allowed = [];
        foreach ($this->routes as $route) {
            if (!preg_match($route['regex'], $req->path, $m)) {
                continue;
            }
            if ($route['method'] !== $req->method) {
                $allowed[] = $route['method'];
                continue;
            }
            array_shift($m);
            $req->params = array_combine($route['keys'], $m) ?: [];
            foreach ($route['middleware'] as $mw) {
                $mw($req);
            }
            $handler = $route['handler'];
            if (is_array($handler)) {
                [$class, $method] = $handler;
                $result = (new $class())->$method($req);
            } else {
                $result = $handler($req);
            }
            Response::json($result ?? ['ok' => true]);
        }
        if ($allowed) {
            throw new HttpException(405, 'Metod ruxsat etilmagan');
        }
        throw HttpException::notFound('Endpoint topilmadi');
    }
}
