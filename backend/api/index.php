<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

use App\Controllers\AccountController;
use App\Controllers\Admin\AdminAuthController;
use App\Controllers\Admin\CatalogAdminController;
use App\Controllers\Admin\DashboardController;
use App\Controllers\Admin\OrdersController;
use App\Controllers\Admin\ProductsController;
use App\Controllers\Admin\SystemController;
use App\Controllers\Admin\BranchesController;
use App\Controllers\AuthController;
use App\Controllers\CatalogController;
use App\Controllers\TelegramController;
use App\Controllers\OrderController;
use App\Core\Auth;
use App\Core\Config;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Response;
use App\Core\Router;

Response::securityHeaders();
Response::cors();
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Serverless hosting: create tables + demo menu on first request to an empty database
try {
    if (Config::get('auto_install')) {
        App\Core\Installer::ensure();
    } else {
        App\Core\Installer::ensureMigrated();
    }
} catch (\Throwable $e) {
    error_log('[fastfood][install] ' . $e->getMessage());
    Response::error(503, Config::isDev() ? 'Install: ' . $e->getMessage() : 'Ma\'lumotlar bazasiga ulanib bo\'lmadi');
}

$r = new Router();

// ---------- public
$r->get('/health', fn() => ['ok' => true, 'time' => date('c'), 'db' => App\Core\Db::driver()]);
$r->get('/media/{name}', [App\Controllers\MediaController::class, 'show']);
$r->get('/config', [CatalogController::class, 'config']);
$r->get('/home', [CatalogController::class, 'home']);
$r->get('/categories', [CatalogController::class, 'categories']);
$r->get('/banners', [CatalogController::class, 'banners']);
$r->get('/products', [CatalogController::class, 'products']);
$r->get('/products/{slug}', [CatalogController::class, 'product']);
$r->post('/cart/quote', [CatalogController::class, 'quote']);

// ---------- orders
$r->post('/orders', [OrderController::class, 'create']);
$r->post('/telegram/webhook', [TelegramController::class, 'webhook']);
$r->get('/telegram/check', [TelegramController::class, 'check']);
$r->get('/orders/{code}', [OrderController::class, 'show']);
$r->post('/orders/{code}/cancel', [OrderController::class, 'cancel']);
$r->post('/orders/{code}/pay', [OrderController::class, 'pay']);

// ---------- payment provider callbacks
$r->post('/payments/click/prepare', [OrderController::class, 'clickPrepare']);
$r->post('/payments/click/complete', [OrderController::class, 'clickComplete']);
$r->post('/payments/payme', [OrderController::class, 'payme']);

// ---------- customer auth & account
$r->post('/auth/register', [AuthController::class, 'register']);
$r->post('/auth/login', [AuthController::class, 'login']);
$r->post('/auth/logout', [AuthController::class, 'logout']);
$r->get('/auth/me', [AuthController::class, 'me']);

$r->group('/account', [Auth::userMiddleware()], function (Router $r) {
    $r->put('/profile', [AccountController::class, 'updateProfile']);
    $r->put('/password', [AccountController::class, 'changePassword']);
    $r->get('/orders', [AccountController::class, 'orders']);
    $r->get('/addresses', [AccountController::class, 'addresses']);
    $r->post('/addresses', [AccountController::class, 'createAddress']);
    $r->put('/addresses/{id}', [AccountController::class, 'updateAddress']);
    $r->delete('/addresses/{id}', [AccountController::class, 'deleteAddress']);
    $r->get('/favorites', [AccountController::class, 'favorites']);
    $r->post('/favorites/{id}', [AccountController::class, 'addFavorite']);
    $r->delete('/favorites/{id}', [AccountController::class, 'removeFavorite']);
    $r->get('/bonuses', [AccountController::class, 'bonuses']);
});

// ---------- admin
$r->post('/admin/auth/login', [AdminAuthController::class, 'login']);

$r->group('/admin', [Auth::adminMiddleware()], function (Router $r) {
    $r->get('/auth/me', [AdminAuthController::class, 'me']);
    $r->post('/auth/logout', [AdminAuthController::class, 'logout']);
    $r->post('/auth/password', [AdminAuthController::class, 'changePassword']);

    $r->get('/dashboard', [DashboardController::class, 'index']);
    $r->get('/orders', [OrdersController::class, 'index']);
    $r->get('/orders/poll', [OrdersController::class, 'poll']);
    $r->get('/orders/{id}', [OrdersController::class, 'show']);
    $r->patch('/orders/{id}/status', [OrdersController::class, 'updateStatus']);

    // catalog management — managers & owners only
    $catalog = [Auth::adminMiddleware(['owner', 'manager'])];
    $r->get('/products', [ProductsController::class, 'index'], $catalog);
    $r->post('/products', [ProductsController::class, 'store'], $catalog);
    $r->get('/products/{id}', [ProductsController::class, 'show'], $catalog);
    $r->put('/products/{id}', [ProductsController::class, 'update'], $catalog);
    $r->delete('/products/{id}', [ProductsController::class, 'destroy'], $catalog);

    $r->get('/categories', [CatalogAdminController::class, 'categories'], $catalog);
    $r->post('/categories', [CatalogAdminController::class, 'storeCategory'], $catalog);
    $r->put('/categories/{id}', [CatalogAdminController::class, 'updateCategory'], $catalog);
    $r->delete('/categories/{id}', [CatalogAdminController::class, 'destroyCategory'], $catalog);

    $r->get('/banners', [CatalogAdminController::class, 'banners'], $catalog);
    $r->post('/banners', [CatalogAdminController::class, 'storeBanner'], $catalog);
    $r->put('/banners/{id}', [CatalogAdminController::class, 'updateBanner'], $catalog);
    $r->delete('/banners/{id}', [CatalogAdminController::class, 'destroyBanner'], $catalog);

    $r->get('/promo-codes', [CatalogAdminController::class, 'promos'], $catalog);
    $r->post('/promo-codes', [CatalogAdminController::class, 'storePromo'], $catalog);
    $r->put('/promo-codes/{id}', [CatalogAdminController::class, 'updatePromo'], $catalog);
    $r->delete('/promo-codes/{id}', [CatalogAdminController::class, 'destroyPromo'], $catalog);

    $r->post('/upload', [SystemController::class, 'upload'], $catalog);

    $r->get('/customers', [SystemController::class, 'customers'], $catalog);
    $r->patch('/customers/{id}', [SystemController::class, 'updateCustomer'], $catalog);

    $r->get('/telegram', [TelegramController::class, 'status'], $catalog);
    $r->post('/telegram/setup', [TelegramController::class, 'setup'], $catalog);

    $r->get('/branches', [BranchesController::class, 'index'], $catalog);
    $r->post('/branches', [BranchesController::class, 'store'], $catalog);
    $r->put('/branches/{id}', [BranchesController::class, 'update'], $catalog);
    $r->delete('/branches/{id}', [BranchesController::class, 'destroy'], $catalog);

    $r->get('/settings', [SystemController::class, 'settings'], $catalog);
    $r->put('/settings', [SystemController::class, 'updateSettings'], $catalog);

    $owner = [Auth::adminMiddleware(['owner'])];
    $r->get('/admins', [SystemController::class, 'admins'], $owner);
    $r->post('/admins', [SystemController::class, 'storeAdmin'], $owner);
    $r->patch('/admins/{id}', [SystemController::class, 'updateAdmin'], $owner);
});

try {
    $r->dispatch(Request::capture());
} catch (HttpException $e) {
    Response::error($e->status, $e->getMessage(), $e->errors, $e->errorCode);
} catch (\PDOException $e) {
    error_log('[fastfood][db] ' . $e->getMessage());
    Response::error(500, Config::isDev() ? 'DB: ' . $e->getMessage() : 'Server xatosi. Birozdan so\'ng qayta urinib ko\'ring.');
} catch (\Throwable $e) {
    error_log('[fastfood] ' . $e::class . ': ' . $e->getMessage() . ' @ ' . $e->getFile() . ':' . $e->getLine());
    Response::error(500, Config::isDev() ? $e->getMessage() : 'Server xatosi. Birozdan so\'ng qayta urinib ko\'ring.');
}
