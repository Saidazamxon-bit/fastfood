<?php
// Local development server router:  php -S 127.0.0.1:8000 dev-router.php  (run inside backend/)
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
if (str_starts_with($path, '/api/uploads/') && is_file(__DIR__ . $path)) {
    return false; // serve static file
}
if (str_starts_with($path, '/api')) {
    $_SERVER['SCRIPT_NAME'] = '/api/index.php';
    require __DIR__ . '/api/index.php';
    return true;
}
http_response_code(404);
echo 'Not found';
