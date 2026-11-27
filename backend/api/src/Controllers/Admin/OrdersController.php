<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Auth;
use App\Core\Db;
use App\Core\HttpException;
use App\Core\Request;
use App\Core\Util;
use App\Core\Validator;
use App\Services\OrderService;

final class OrdersController
{
    public function index(Request $req): array
    {
        [$page, $per, $offset] = Util::page($req, 20, 100);
        $where = ['1=1'];
        $params = [];
        $status = $req->query('status');
        if ($status === 'active') {
            $where[] = "status IN ('new','preparing','handed_to_courier','on_the_way')";
        } elseif ($status && in_array($status, OrderService::STATUSES, true)) {
            $where[] = 'status = :status';
            $params['status'] = $status;
        }
        if ($q = $req->query('q')) {
            $where[] = '(code LIKE :q1 OR customer_phone LIKE :q2 OR customer_name LIKE :q3)';
            $params['q1'] = $params['q2'] = $params['q3'] = Util::likeEscape(mb_substr((string)$q, 0, 40));
        }
        if (($from = $req->query('date_from')) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) {
            $where[] = 'created_at >= :from';
            $params['from'] = $from;
        }
        if (($to = $req->query('date_to')) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) {
            $where[] = 'created_at < :to';
            $params['to'] = date('Y-m-d', strtotime($to . ' +1 day'));
        }
        if (($pm = $req->query('payment_method')) && in_array($pm, ['cash', 'card_courier', 'click', 'payme'], true)) {
            $where[] = 'payment_method = :pm';
            $params['pm'] = $pm;
        }
        $w = implode(' AND ', $where);
        $total = (int)Db::value("SELECT COUNT(*) FROM orders WHERE $w", $params);
        $rows = Db::all("SELECT * FROM orders WHERE $w ORDER BY id DESC LIMIT $per OFFSET $offset", $params);

        $counts = ['all' => 0, 'active' => 0];
        foreach (Db::all('SELECT status, COUNT(*) c FROM orders GROUP BY status') as $r) {
            $counts[$r['status']] = (int)$r['c'];
            $counts['all'] += (int)$r['c'];
            if (!in_array($r['status'], ['delivered', 'cancelled'], true)) {
                $counts['active'] += (int)$r['c'];
            }
        }

        return [
            'data' => array_map(static function ($o) {
                $count = (int)Db::value('SELECT COALESCE(SUM(quantity),0) FROM order_items WHERE order_id = ?', [$o['id']]);
                return [
                    'id' => (int)$o['id'], 'code' => $o['code'], 'customer_name' => $o['customer_name'], 'customer_phone' => $o['customer_phone'],
                    'order_type' => $o['order_type'], 'address' => $o['address'], 'total' => (int)$o['total'], 'items_count' => $count,
                    'payment_method' => $o['payment_method'], 'payment_status' => $o['payment_status'],
                    'status' => $o['status'], 'status_label' => OrderService::STATUS_LABELS[$o['status']],
                    'allowed_statuses' => OrderService::TRANSITIONS[$o['status']], 'created_at' => $o['created_at'],
                ];
            }, $rows),
            'meta' => ['page' => $page, 'per_page' => $per, 'total' => $total, 'counts' => $counts],
        ];
    }

    public function show(Request $req): array
    {
        $o = OrderService::find((int)$req->param('id'));
        if (!$o) {
            throw HttpException::notFound('Buyurtma topilmadi');
        }
        return OrderService::present($o, false, true);
    }

    public function updateStatus(Request $req): array
    {
        $d = Validator::validate($req->json(), [
            'status' => 'required|in:' . implode(',', OrderService::STATUSES),
            'note' => 'string|max:255',
        ]);
        $admin = Auth::admin($req);
        $o = OrderService::changeStatus((int)$req->param('id'), $d['status'], (int)$admin['id'], $d['note'] ?? null);
        return OrderService::present($o, false, true);
    }

    /** Lightweight poll endpoint for "new order" notifications */
    public function poll(Request $req): array
    {
        $since = (int)$req->query('since_id', 0);
        return [
            'latest_id' => (int)Db::value('SELECT COALESCE(MAX(id),0) FROM orders'),
            'new_count' => (int)Db::value("SELECT COUNT(*) FROM orders WHERE status = 'new'"),
            'new_since' => (int)Db::value('SELECT COUNT(*) FROM orders WHERE id > ?', [$since]),
        ];
    }
}
