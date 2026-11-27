<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Util;
use App\Core\Validator;

final class ProductsController
{
    public function index(Request $req): array
    {
        $where = ['1=1'];
        $params = [];
        if ($cid = (int)$req->query('category_id', 0)) {
            $where[] = 'p.category_id = :cid';
            $params['cid'] = $cid;
        }
        if ($q = $req->query('q')) {
            $where[] = 'p.name LIKE :q';
            $params['q'] = Util::likeEscape(mb_substr((string)$q, 0, 60));
        }
        $rows = Db::all(
            'SELECT p.*, c.name AS category_name FROM products p JOIN categories c ON c.id = p.category_id
             WHERE ' . implode(' AND ', $where) . ' ORDER BY c.sort_order, p.sort_order, p.id',
            $params
        );
        return array_map([Util::class, 'castProduct'], $rows);
    }

    public function show(Request $req): array
    {
        $p = Db::one('SELECT * FROM products WHERE id = ?', [(int)$req->param('id')]);
        if (!$p) {
            throw HttpException::notFound('Mahsulot topilmadi');
        }
        $p = Util::castProduct($p);
        $p['options'] = array_map(static fn($o) => [
            'id' => (int)$o['id'], 'type' => $o['type'], 'name' => $o['name'], 'price' => (int)$o['price'],
            'is_default' => (bool)$o['is_default'], 'sort_order' => (int)$o['sort_order'],
        ], Db::all('SELECT * FROM product_options WHERE product_id = ? ORDER BY type, sort_order, id', [$p['id']]));
        return $p;
    }

    private function rules(bool $partial): array
    {
        $req = $partial ? '' : 'required|';
        return [
            'category_id' => $req . 'int|min:1',
            'name' => $req . 'string|min:2|max:150',
            'short_description' => 'string|max:255',
            'description' => 'string|max:5000',
            'price' => $req . 'int|min:0|max:100000000',
            'old_price' => 'int|min:0|max:100000000',
            'image' => 'string|url_or_path|max:255',
            'weight' => 'string|max:50',
            'calories' => 'int|min:0|max:100000',
            'rating' => 'numeric|min:0|max:5',
            'is_popular' => 'bool',
            'is_new' => 'bool',
            'is_available' => 'bool',
            'is_active' => 'bool',
            'sort_order' => 'int|min:-10000|max:10000',
            'ingredients' => 'array',
            'options' => 'array',
        ];
    }

    private function prepare(array $d): array
    {
        $row = [];
        foreach (['category_id', 'name', 'short_description', 'description', 'price', 'old_price', 'image', 'weight', 'calories', 'rating', 'sort_order'] as $k) {
            if (array_key_exists($k, $d)) {
                $row[$k] = $d[$k];
            }
        }
        foreach (['is_popular', 'is_new', 'is_available', 'is_active'] as $k) {
            if (array_key_exists($k, $d)) {
                $row[$k] = $d[$k] ? 1 : 0;
            }
        }
        if (array_key_exists('ingredients', $d)) {
            $ing = array_values(array_filter(array_map(static fn($s) => mb_substr(trim((string)$s), 0, 60), (array)$d['ingredients']), 'strlen'));
            $row['ingredients'] = json_encode(array_slice($ing, 0, 30), JSON_UNESCAPED_UNICODE);
        }
        if (isset($row['category_id']) && !Db::value('SELECT id FROM categories WHERE id = ?', [$row['category_id']])) {
            throw HttpException::unprocessable('Kategoriya topilmadi', ['category_id' => 'Topilmadi']);
        }
        if (isset($row['old_price'], $row['price']) && $row['old_price'] !== null && $row['old_price'] <= $row['price']) {
            $row['old_price'] = null; // old price must be higher to show as a discount
        }
        return $row;
    }

    private function saveOptions(int $productId, array $options): void
    {
        if (count($options) > 60) {
            throw HttpException::unprocessable('Juda ko\'p variantlar');
        }
        $keepIds = [];
        $sort = 0;
        $defaults = ['size' => false, 'sauce' => false];
        foreach ($options as $i => $o) {
            $o = Validator::validate(is_array($o) ? $o : [], [
                'id' => 'int|min:1',
                'type' => 'required|in:size,extra,sauce',
                'name' => 'required|string|min:1|max:100',
                'price' => 'required|int|min:-10000000|max:10000000',
                'is_default' => 'bool',
            ]);
            $isDefault = !empty($o['is_default']) && $o['type'] !== 'extra' && !$defaults[$o['type']];
            if ($isDefault) {
                $defaults[$o['type']] = true;
            }
            $row = ['type' => $o['type'], 'name' => $o['name'], 'price' => $o['price'], 'is_default' => $isDefault ? 1 : 0, 'sort_order' => ++$sort];
            if (!empty($o['id']) && Db::value('SELECT id FROM product_options WHERE id = ? AND product_id = ?', [$o['id'], $productId])) {
                Db::update('product_options', $row, 'id = :id', ['id' => $o['id']]);
                $keepIds[] = (int)$o['id'];
            } else {
                $keepIds[] = Db::insert('product_options', $row + ['product_id' => $productId]);
            }
        }
        $sql = 'DELETE FROM product_options WHERE product_id = ?';
        if ($keepIds) {
            $sql .= ' AND id NOT IN (' . implode(',', array_map('intval', $keepIds)) . ')';
        }
        Db::query($sql, [$productId]);
    }

    public function store(Request $req): array
    {
        $d = Validator::validate($req->json(), $this->rules(false));
        $row = $this->prepare($d);
        $row['slug'] = Util::uniqueSlug('products', Util::slugify($row['name']));
        $id = Db::transaction(function () use ($row, $d) {
            $id = Db::insert('products', $row);
            if (isset($d['options'])) {
                $this->saveOptions($id, $d['options']);
            }
            return $id;
        });
        $req->params['id'] = (string)$id;
        return $this->show($req);
    }

    public function update(Request $req): array
    {
        $id = (int)$req->param('id');
        $existing = Db::one('SELECT id, name, price, old_price FROM products WHERE id = ?', [$id]);
        if (!$existing) {
            throw HttpException::notFound('Mahsulot topilmadi');
        }
        $d = Validator::validate($req->json(), $this->rules(true));
        if (array_key_exists('old_price', $d) && !array_key_exists('price', $d)) {
            $d['price'] = (int)$existing['price'];
        }
        $row = $this->prepare($d);
        if (isset($row['name']) && $row['name'] !== $existing['name']) {
            $row['slug'] = Util::uniqueSlug('products', Util::slugify($row['name']), $id);
        }
        Db::transaction(function () use ($row, $d, $id) {
            Db::update('products', $row, 'id = :id', ['id' => $id]);
            if (isset($d['options'])) {
                $this->saveOptions($id, $d['options']);
            }
        });
        return $this->show($req);
    }

    public function destroy(Request $req): array
    {
        $id = (int)$req->param('id');
        $n = Db::query('DELETE FROM products WHERE id = ?', [$id])->rowCount();
        if (!$n) {
            throw HttpException::notFound('Mahsulot topilmadi');
        }
        return ['ok' => true];
    }
}
