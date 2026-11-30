<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Auth;
use App\Core\Config;
use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Settings;
use App\Core\Util;
use App\Core\Validator;
use App\Payments\PaymentGateway;

/** Customers, settings, uploads */
final class SystemController
{
    // ---------- customers
    public function customers(Request $req): array
    {
        [$page, $per, $offset] = Util::page($req, 25, 100);
        $where = '1=1';
        $params = [];
        if ($q = $req->query('q')) {
            $where = '(u.name LIKE :q1 OR u.phone LIKE :q2)';
            $params['q1'] = $params['q2'] = Util::likeEscape(mb_substr((string)$q, 0, 40));
        }
        $total = (int)Db::value("SELECT COUNT(*) FROM users u WHERE $where", $params);
        $rows = Db::all(
            "SELECT u.id, u.name, u.phone, u.email, u.bonus_balance, u.is_blocked, u.created_at,
                (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status <> 'cancelled') AS orders_count,
                (SELECT COALESCE(SUM(total),0) FROM orders o WHERE o.user_id = u.id AND o.status <> 'cancelled') AS total_spent,
                (SELECT MAX(created_at) FROM orders o WHERE o.user_id = u.id) AS last_order_at
             FROM users u WHERE $where ORDER BY u.id DESC LIMIT $per OFFSET $offset",
            $params
        );
        return [
            'data' => array_map(static fn($u) => [
                'id' => (int)$u['id'], 'bonus_balance' => (int)$u['bonus_balance'], 'is_blocked' => (bool)$u['is_blocked'],
                'orders_count' => (int)$u['orders_count'], 'total_spent' => (int)$u['total_spent'],
            ] + $u, $rows),
            'meta' => ['page' => $page, 'per_page' => $per, 'total' => $total],
        ];
    }

    public function updateCustomer(Request $req): array
    {
        $id = (int)$req->param('id');
        if (!Db::value('SELECT id FROM users WHERE id = ?', [$id])) {
            throw HttpException::notFound('Mijoz topilmadi');
        }
        $d = Validator::validate($req->json(), [
            'is_blocked' => 'bool',
            'bonus_adjust' => 'int|min:-10000000|max:10000000',
            'bonus_note' => 'string|max:255',
        ]);
        Db::transaction(function () use ($d, $id) {
            if (array_key_exists('is_blocked', $d)) {
                Db::update('users', ['is_blocked' => $d['is_blocked'] ? 1 : 0], 'id = :id', ['id' => $id]);
                if ($d['is_blocked']) {
                    Db::query("DELETE FROM auth_tokens WHERE subject_type = 'user' AND subject_id = ?", [$id]);
                }
            }
            if (!empty($d['bonus_adjust'])) {
                $bal = (int)Db::value('SELECT bonus_balance FROM users WHERE id = ? FOR UPDATE', [$id]);
                $adj = max(-$bal, (int)$d['bonus_adjust']);
                Db::query('UPDATE users SET bonus_balance = bonus_balance + ? WHERE id = ?', [$adj, $id]);
                Db::insert('bonus_transactions', ['user_id' => $id, 'amount' => $adj, 'type' => 'manual', 'note' => $d['bonus_note'] ?? 'Administrator tomonidan']);
            }
        });
        return ['ok' => true];
    }

    // ---------- settings
    public function settings(Request $req): array
    {
        $s = Settings::all();
        $s['working_hours'] = Settings::workingHours();
        return [
            'settings' => $s,
            'is_open' => Settings::isOpen(),
            'payments' => [
                'click' => PaymentGateway::isAvailable('click'),
                'payme' => PaymentGateway::isAvailable('payme'),
            ],
        ];
    }

    public function updateSettings(Request $req): array
    {
        $in = $req->json();
        $d = Validator::validate($in, [
            'restaurant_name' => 'string|min:2|max:100',
            'restaurant_phone' => 'string|max:30',
            'restaurant_address' => 'string|max:255',
            'restaurant_about' => 'string|max:2000',
            'restaurant_lat' => 'numeric|min:-90|max:90',
            'restaurant_lng' => 'numeric|min:-180|max:180',
            'delivery_enabled' => 'bool',
            'pickup_enabled' => 'bool',
            'delivery_base_fee' => 'int|min:0|max:10000000',
            'delivery_free_radius_km' => 'numeric|min:0|max:500',
            'delivery_per_km' => 'int|min:0|max:1000000',
            'delivery_max_km' => 'numeric|min:0|max:500',
            'free_delivery_from' => 'int|min:0|max:100000000',
            'min_order_amount' => 'int|min:0|max:100000000',
            'delivery_time_min' => 'int|min:1|max:600',
            'delivery_time_max' => 'int|min:1|max:600',
            'bonus_percent' => 'int|min:0|max:50',
            'bonus_max_spend_percent' => 'int|min:0|max:100',
            'accepting_orders' => 'bool',
            'working_hours' => 'array',
            'telegram_admin_chats' => 'string|max:255',
            'telegram_notify_customers' => 'bool',
        ]);
        if (isset($d['telegram_admin_chats'])) {
            $ids = array_filter(array_map('trim', preg_split('/[\s,;]+/', $d['telegram_admin_chats'])));
            foreach ($ids as $id) {
                if (!preg_match('/^-?\d{3,20}$/', $id)) {
                    throw HttpException::unprocessable("Telegram chat ID faqat raqamlardan iborat bo'lishi kerak", ['telegram_admin_chats' => "Noto'g'ri ID: $id"]);
                }
            }
            $d['telegram_admin_chats'] = implode(',', $ids);
        }
        $save = [];
        foreach ($d as $k => $v) {
            if ($k === 'working_hours') {
                $wh = [];
                foreach (Settings::DAYS as $day) {
                    $row = is_array($v[$day] ?? null) ? $v[$day] : [];
                    $r = Validator::validate($row, ['open' => 'required|time', 'close' => 'required|time', 'closed' => 'bool']);
                    $wh[$day] = ['open' => $r['open'], 'close' => $r['close'], 'closed' => (bool)($r['closed'] ?? false)];
                }
                $save[$k] = json_encode($wh);
            } elseif (is_bool($v)) {
                $save[$k] = $v ? '1' : '0';
            } elseif ($v !== null) {
                $save[$k] = (string)$v;
            }
        }
        Settings::set($save);
        return $this->settings($req);
    }

    // ---------- uploads
    public function upload(Request $req): array
    {
        $f = $req->files['file'] ?? null;
        if (!$f || !is_array($f) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
            throw HttpException::unprocessable('Fayl yuklanmadi', ['file' => 'Rasm tanlang']);
        }
        $max = (int)Config::get('uploads.max_size_mb', 5) * 1024 * 1024;
        if ($f['size'] > $max) {
            throw HttpException::unprocessable('Fayl hajmi juda katta (maks. ' . Config::get('uploads.max_size_mb', 5) . ' MB)');
        }
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
        $ext = match ($mime) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => null,
        };
        if (!$ext || @getimagesize($f['tmp_name']) === false) {
            throw HttpException::unprocessable('Faqat JPG, PNG yoki WEBP rasmlar qabul qilinadi');
        }
        $useDb = Config::get('uploads.driver', 'file') === 'db';
        $name = bin2hex(random_bytes(12)) . '.' . $ext;
        if ($useDb) {
            $target = tempnam(sys_get_temp_dir(), 'ffimg');
        } else {
            $dir = dirname(__DIR__, 3) . '/uploads/' . date('Y/m');
            if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
                throw new HttpException(500, 'Yuklash papkasini yaratib bo\'lmadi');
            }
            $target = $dir . '/' . $name;
        }

        // Re-encode with GD when available: strips metadata and any embedded payloads, limits dimensions
        $saved = false;
        if (extension_loaded('gd')) {
            $img = match ($ext) {
                'jpg' => @imagecreatefromjpeg($f['tmp_name']),
                'png' => @imagecreatefrompng($f['tmp_name']),
                'webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($f['tmp_name']) : false,
            };
            if ($img) {
                $w = imagesx($img);
                $h = imagesy($img);
                $limit = 1600;
                if ($w > $limit || $h > $limit) {
                    $scale = $limit / max($w, $h);
                    $resized = imagescale($img, (int)round($w * $scale), (int)round($h * $scale));
                    if ($resized) {
                        imagedestroy($img);
                        $img = $resized;
                    }
                }
                if ($ext !== 'jpg') {
                    imagealphablending($img, false);
                    imagesavealpha($img, true);
                }
                $saved = match ($ext) {
                    'jpg' => imagejpeg($img, $target, 85),
                    'png' => imagepng($img, $target, 7),
                    'webp' => imagewebp($img, $target, 85),
                };
                imagedestroy($img);
            }
        }
        if (!$saved && !move_uploaded_file($f['tmp_name'], $target)) {
            throw new HttpException(500, 'Faylni saqlab bo\'lmadi');
        }
        if ($useDb) {
            $bytes = (string)file_get_contents($target);
            @unlink($target);
            Db::insert('media', ['name' => $name, 'mime' => $mime, 'size' => strlen($bytes), 'data' => base64_encode($bytes)]);
            return ['url' => '/api/media/' . $name];
        }
        @chmod($target, 0644);
        $base = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/');
        return ['url' => $base . '/uploads/' . date('Y/m') . '/' . $name];
    }

    // ---------- admin users (owner only)
    public function admins(Request $req): array
    {
        return array_map(static fn($a) => ['id' => (int)$a['id'], 'is_active' => (bool)$a['is_active']] + $a,
            Db::all('SELECT id, name, email, role, is_active, last_login_at, created_at FROM admins ORDER BY id'));
    }

    public function storeAdmin(Request $req): array
    {
        $d = Validator::validate($req->json(), [
            'name' => 'required|string|min:2|max:100',
            'email' => 'required|email|max:150',
            'password' => 'required|string|min:10|max:72',
            'role' => 'required|in:owner,manager,operator',
        ]);
        $email = strtolower($d['email']);
        if (Db::value('SELECT id FROM admins WHERE email = ?', [$email])) {
            throw HttpException::unprocessable('Bu email band', ['email' => 'Band']);
        }
        $id = Db::insert('admins', [
            'name' => $d['name'], 'email' => $email, 'role' => $d['role'],
            'password_hash' => password_hash($d['password'], PASSWORD_DEFAULT),
        ]);
        return ['id' => $id];
    }

    public function updateAdmin(Request $req): array
    {
        $id = (int)$req->param('id');
        $me = Auth::admin($req);
        $d = Validator::validate($req->json(), ['is_active' => 'bool', 'role' => 'in:owner,manager,operator', 'password' => 'string|min:10|max:72']);
        if ($id === (int)$me['id'] && (isset($d['role']) || (isset($d['is_active']) && !$d['is_active']))) {
            throw HttpException::unprocessable('O\'zingizning rolingiz yoki holatingizni o\'zgartira olmaysiz');
        }
        $row = [];
        if (isset($d['is_active'])) $row['is_active'] = $d['is_active'] ? 1 : 0;
        if (isset($d['role'])) $row['role'] = $d['role'];
        if (!empty($d['password'])) $row['password_hash'] = password_hash($d['password'], PASSWORD_DEFAULT);
        Db::update('admins', $row, 'id = :id', ['id' => $id]);
        if (isset($row['is_active']) && !$row['is_active'] || isset($row['password_hash'])) {
            Db::query("DELETE FROM auth_tokens WHERE subject_type = 'admin' AND subject_id = ?", [$id]);
        }
        return ['ok' => true];
    }
}
