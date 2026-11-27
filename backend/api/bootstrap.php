<?php
declare(strict_types=1);

if (PHP_VERSION_ID < 80200) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => ['message' => 'PHP 8.2 yoki undan yuqori versiya talab qilinadi']]);
    exit;
}

spl_autoload_register(static function (string $class): void {
    if (!str_starts_with($class, 'App\\')) {
        return;
    }
    $file = __DIR__ . '/src/' . str_replace('\\', '/', substr($class, 4)) . '.php';
    if (is_file($file)) {
        require $file;
    }
});

$configFile = getenv('FASTFOOD_CONFIG') ?: __DIR__ . '/config.php';
$config = is_file($configFile) ? require $configFile : App\Core\EnvConfig::build();
if (!$config) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => ['message' => 'Sozlama topilmadi: config.php yarating yoki DATABASE_URL muhit o\'zgaruvchisini bering.']]);
    exit;
}

App\Core\Config::load($config);
date_default_timezone_set(App\Core\Config::get('timezone', 'Asia/Tashkent'));
