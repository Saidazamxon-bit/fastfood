<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Util;
use App\Core\Validator;

/** Categories, banners (promotions) and promo codes */
final class CatalogAdminController
{
    // ---------- categories
    public function categories(Request $req): array
    {
        return array_map(static fn($c) => [
            'id' => (int)$c['id'], 'name' => $c['name'], 'slug' => $c['slug'], 'icon' => $c['icon'], 'image' => $c['image'],
            'sort_order' => (int)$c['sort_order'], 'is_active' => (bool)$c['is_active'], 'products_count' => (int)$c['products_count'],
        ], Db::all('SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS products_count FROM categories c ORDER BY c.sort_order, c.id'));
    }

    private function categoryData(Request $req, bool $partial): array
    {
        $r = $partial ? '' : 'required|';
        $d = Validator::validate($req->json(), [
            'name' => $r . 'string|min:2|max:100',
            'icon' => 'string|max:20',
            'image' => 'string|url_or_path|max:255',
            'sort_order' => 'int|min:-1000|max:1000',
            'is_active' => 'bool',
        ]);
        if (array_key_exists('is_active', $d)) {
            $d['is_active'] = $d['is_active'] ? 1 : 0;
        }
        return $d;
    }

    public function storeCategory(Request $req): array
    {
        $d = $this->categoryData($req, false);
        $d['slug'] = Util::uniqueSlug('categories', Util::slugify($d['name']));
        $id = Db::insert('categories', $d);
        return Db::one('SELECT * FROM categories WHERE id = ?', [$id]);
    }

    public function updateCategory(Request $req): array
    {
        $id = (int)$req->param('id');
        if (!Db::value('SELECT id FROM categories WHERE id = ?', [$id])) {
            throw HttpException::notFound('Kategoriya topilmadi');
        }
        Db::update('categories', $this->categoryData($req, true), 'id = :id', ['id' => $id]);
        return Db::one('SELECT * FROM categories WHERE id = ?', [$id]);
    }

    public function destroyCategory(Request $req): array
    {
        $id = (int)$req->param('id');
        if ((int)Db::value('SELECT COUNT(*) FROM products WHERE category_id = ?', [$id]) > 0) {
            throw HttpException::unprocessable('Kategoriyada mahsulotlar bor. Avval ularni boshqa kategoriyaga o\'tkazing yoki o\'chiring.');
        }
        if (!Db::query('DELETE FROM categories WHERE id = ?', [$id])->rowCount()) {
            throw HttpException::notFound('Kategoriya topilmadi');
        }
        return ['ok' => true];
    }

    // ---------- banners
    public function banners(Request $req): array
    {
        return array_map(static fn($b) => ['id' => (int)$b['id'], 'sort_order' => (int)$b['sort_order'], 'is_active' => (bool)$b['is_active']] + $b,
            Db::all('SELECT * FROM banners ORDER BY sort_order, id'));
    }

    private function bannerData(Request $req, bool $partial): array
    {
        $r = $partial ? '' : 'required|';
        $d = Validator::validate($req->json(), [
            'title' => $r . 'string|min:2|max:150',
            'subtitle' => 'string|max:255',
            'badge' => 'string|max:50',
            'image' => 'string|url_or_path|max:255',
            'link' => 'string|max:255',
            'bg_color' => 'string|max:20',
            'sort_order' => 'int|min:-1000|max:1000',
            'is_active' => 'bool',
            'starts_at' => 'date',
            'ends_at' => 'date',
        ]);
        if (isset($d['link']) && $d['link'] !== null && !preg_match('#^(/[A-Za-z0-9_\-./?=&%]*|https://\S+)$#', $d['link'])) {
            throw HttpException::unprocessable('Havola "/" yoki "https://" bilan boshlanishi kerak', ['link' => 'Noto\'g\'ri havola']);
        }
        if (isset($d['bg_color']) && $d['bg_color'] !== null && !preg_match('/^#[0-9a-fA-F]{6}$/', $d['bg_color'])) {
            throw HttpException::unprocessable('Rang #RRGGBB formatida bo\'lishi kerak', ['bg_color' => 'Noto\'g\'ri rang']);
        }
        if (array_key_exists('is_active', $d)) {
            $d['is_active'] = $d['is_active'] ? 1 : 0;
        }
        return $d;
    }

    public function storeBanner(Request $req): array
    {
        $id = Db::insert('banners', $this->bannerData($req, false));
        return Db::one('SELECT * FROM banners WHERE id = ?', [$id]);
    }

    public function updateBanner(Request $req): array
    {
        $id = (int)$req->param('id');
        if (!Db::value('SELECT id FROM banners WHERE id = ?', [$id])) {
            throw HttpException::notFound('Aksiya topilmadi');
        }
        Db::update('banners', $this->bannerData($req, true), 'id = :id', ['id' => $id]);
        return Db::one('SELECT * FROM banners WHERE id = ?', [$id]);
    }

    public function destroyBanner(Request $req): array
    {
        if (!Db::query('DELETE FROM banners WHERE id = ?', [(int)$req->param('id')])->rowCount()) {
            throw HttpException::notFound('Aksiya topilmadi');
        }
        return ['ok' => true];
    }

    // ---------- promo codes
    public function promos(Request $req): array
    {
        return array_map([$this, 'castPromo'], Db::all('SELECT * FROM promo_codes ORDER BY id DESC'));
    }

    private function castPromo(array $p): array
    {
        foreach (['id', 'value', 'min_order', 'used_count'] as $k) $p[$k] = (int)$p[$k];
        foreach (['max_discount', 'usage_limit', 'per_user_limit'] as $k) $p[$k] = $p[$k] !== null ? (int)$p[$k] : null;
        $p['is_active'] = (bool)$p['is_active'];
        return $p;
    }

    private function promoData(Request $req, bool $partial, ?int $id = null): array
    {
        $r = $partial ? '' : 'required|';
        $d = Validator::validate($req->json(), [
            'code' => $r . 'string|min:3|max:40',
            'description' => 'string|max:255',
            'type' => $r . 'in:percent,fixed,free_delivery',
            'value' => 'int|min:0|max:100000000',
            'min_order' => 'int|min:0|max:100000000',
            'max_discount' => 'int|min:0|max:100000000',
            'usage_limit' => 'int|min:1|max:10000000',
            'per_user_limit' => 'int|min:1|max:1000',
            'starts_at' => 'date',
            'ends_at' => 'date',
            'is_active' => 'bool',
        ]);
        if (isset($d['code'])) {
            $d['code'] = strtoupper($d['code']);
            if (!preg_match('/^[A-Z0-9_-]+$/', $d['code'])) {
                throw HttpException::unprocessable('Kod faqat lotin harflari va raqamlardan iborat bo\'lsin', ['code' => 'Noto\'g\'ri format']);
            }
            if (Db::value('SELECT id FROM promo_codes WHERE code = ? AND id <> ?', [$d['code'], $id ?? 0])) {
                throw HttpException::unprocessable('Bunday kod mavjud', ['code' => 'Band']);
            }
        }
        if (($d['type'] ?? null) === 'percent' && isset($d['value']) && ($d['value'] < 1 || $d['value'] > 100)) {
            throw HttpException::unprocessable('Foiz 1–100 oralig\'ida', ['value' => '1–100']);
        }
        if (array_key_exists('is_active', $d)) {
            $d['is_active'] = $d['is_active'] ? 1 : 0;
        }
        $d['value'] ??= $partial ? null : 0;
        if ($d['value'] === null) unset($d['value']);
        if (!$partial) $d['min_order'] ??= 0;
        return $d;
    }

    public function storePromo(Request $req): array
    {
        $id = Db::insert('promo_codes', $this->promoData($req, false));
        return $this->castPromo(Db::one('SELECT * FROM promo_codes WHERE id = ?', [$id]));
    }

    public function updatePromo(Request $req): array
    {
        $id = (int)$req->param('id');
        if (!Db::value('SELECT id FROM promo_codes WHERE id = ?', [$id])) {
            throw HttpException::notFound('Promo-kod topilmadi');
        }
        Db::update('promo_codes', $this->promoData($req, true, $id), 'id = :id', ['id' => $id]);
        return $this->castPromo(Db::one('SELECT * FROM promo_codes WHERE id = ?', [$id]));
    }

    public function destroyPromo(Request $req): array
    {
        if (!Db::query('DELETE FROM promo_codes WHERE id = ?', [(int)$req->param('id')])->rowCount()) {
            throw HttpException::notFound('Promo-kod topilmadi');
        }
        return ['ok' => true];
    }
}
