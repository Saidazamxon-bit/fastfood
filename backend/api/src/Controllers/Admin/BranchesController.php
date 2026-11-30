<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Validator;
use App\Services\Branches;

/** Restaurant branches: delivery is measured from the nearest one, pickup happens at the chosen one */
final class BranchesController
{
    private const RULES = [
        'name' => 'required|string|min:2|max:100',
        'city' => 'required|string|min:2|max:40',
        'address' => 'required|string|min:3|max:255',
        'phone' => 'string|max:20',
        'lat' => 'required|numeric',
        'lng' => 'required|numeric',
        'is_active' => 'bool',
        'sort_order' => 'int',
    ];

    public function index(Request $req): array
    {
        return Branches::all();
    }

    public function store(Request $req): array
    {
        $d = $this->validated($req);
        $id = Db::insert('branches', $d);
        Branches::reset();
        return $this->find($id);
    }

    public function update(Request $req): array
    {
        $id = (int)$req->param('id');
        $this->find($id);
        Db::update('branches', $this->validated($req), 'id = ?', [$id]);
        Branches::reset();
        return $this->find($id);
    }

    public function destroy(Request $req): array
    {
        $id = (int)$req->param('id');
        $this->find($id);
        // orders keep the branch name/address snapshot, so history stays readable
        Db::query('DELETE FROM branches WHERE id = ?', [$id]);
        Branches::reset();
        return ['ok' => true];
    }

    private function validated(Request $req): array
    {
        $d = Validator::validate($req->json(), self::RULES);
        if ($d['lat'] < -90 || $d['lat'] > 90 || $d['lng'] < -180 || $d['lng'] > 180) {
            throw HttpException::unprocessable('Koordinatalar noto\'g\'ri', ['lat' => 'Koordinatalar noto\'g\'ri']);
        }
        return [
            'name' => trim($d['name']),
            'city' => trim($d['city']),
            'address' => trim($d['address']),
            'phone' => trim((string)($d['phone'] ?? '')),
            'lat' => (float)$d['lat'],
            'lng' => (float)$d['lng'],
            'is_active' => array_key_exists('is_active', $d) ? ($d['is_active'] ? 1 : 0) : 1,
            'sort_order' => (int)($d['sort_order'] ?? 0),
        ];
    }

    private function find(int $id): array
    {
        $b = Db::one('SELECT * FROM branches WHERE id = ?', [$id]);
        if (!$b) {
            throw HttpException::notFound('Filial topilmadi');
        }
        return Branches::cast($b);
    }
}
