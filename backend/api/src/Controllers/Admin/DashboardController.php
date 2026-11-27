<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Db;
use App\Core\Request;
use App\Services\OrderService;

final class DashboardController
{
    public function index(Request $req): array
    {
        $today = date('Y-m-d');
        $monthStart = date('Y-m-01');
        $prevMonthStart = date('Y-m-01', strtotime('first day of last month'));
        $yesterday = date('Y-m-d', strtotime('-1 day'));

        $sum = static function (string $from, string $to): array {
            $r = Db::one(
                "SELECT COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue
                 FROM orders WHERE status <> 'cancelled' AND created_at >= ? AND created_at < ?",
                [$from, $to]
            );
            return ['orders' => (int)$r['orders'], 'revenue' => (int)$r['revenue']];
        };

        $todayStats = $sum($today, date('Y-m-d', strtotime('+1 day')));
        $yesterdayStats = $sum($yesterday, $today);
        $monthStats = $sum($monthStart, date('Y-m-d', strtotime('+1 day')));
        $prevMonthStats = $sum($prevMonthStart, $monthStart);

        // daily revenue for last 30 days (gaps filled with zero)
        $from30 = date('Y-m-d', strtotime('-29 days'));
        $rows = Db::all(
            "SELECT DATE(created_at) AS d, COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue
             FROM orders WHERE status <> 'cancelled' AND created_at >= ? GROUP BY DATE(created_at)",
            [$from30]
        );
        $byDay = [];
        foreach ($rows as $r) {
            $byDay[$r['d']] = $r;
        }
        $daily = [];
        for ($i = 29; $i >= 0; $i--) {
            $d = date('Y-m-d', strtotime("-$i days"));
            $daily[] = ['date' => $d, 'orders' => (int)($byDay[$d]['orders'] ?? 0), 'revenue' => (int)($byDay[$d]['revenue'] ?? 0)];
        }

        // monthly revenue for last 12 months
        $from12 = date('Y-m-01', strtotime('first day of -11 months'));
        $rows = Db::all(
            'SELECT ' . Db::monthExpr('created_at') . " AS m, COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue
             FROM orders WHERE status <> 'cancelled' AND created_at >= ? GROUP BY " . Db::monthExpr('created_at'),
            [$from12]
        );
        $byMonth = [];
        foreach ($rows as $r) {
            $byMonth[$r['m']] = $r;
        }
        $monthly = [];
        for ($i = 11; $i >= 0; $i--) {
            $m = date('Y-m', strtotime("first day of -$i months"));
            $monthly[] = ['month' => $m, 'orders' => (int)($byMonth[$m]['orders'] ?? 0), 'revenue' => (int)($byMonth[$m]['revenue'] ?? 0)];
        }

        $statusCounts = [];
        foreach (Db::all('SELECT status, COUNT(*) AS c FROM orders WHERE created_at >= ? GROUP BY status', [$today]) as $r) {
            $statusCounts[$r['status']] = (int)$r['c'];
        }
        $active = (int)Db::value("SELECT COUNT(*) FROM orders WHERE status IN ('new','preparing','handed_to_courier','on_the_way')");

        $top = Db::all(
            "SELECT oi.product_id, oi.product_name AS name, SUM(oi.quantity) AS qty, SUM(oi.line_total) AS revenue
             FROM order_items oi JOIN orders o ON o.id = oi.order_id
             WHERE o.status <> 'cancelled' AND o.created_at >= ?
             GROUP BY oi.product_id, oi.product_name ORDER BY qty DESC LIMIT 6",
            [$from30]
        );

        $payMix = Db::all(
            "SELECT payment_method AS method, COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue
             FROM orders WHERE status <> 'cancelled' AND created_at >= ? GROUP BY payment_method ORDER BY orders DESC",
            [$monthStart]
        );

        $recent = Db::all('SELECT * FROM orders ORDER BY id DESC LIMIT 8');

        return [
            'today' => $todayStats + ['avg_check' => $todayStats['orders'] ? intdiv($todayStats['revenue'], $todayStats['orders']) : 0],
            'yesterday' => $yesterdayStats,
            'month' => $monthStats + ['avg_check' => $monthStats['orders'] ? intdiv($monthStats['revenue'], $monthStats['orders']) : 0],
            'prev_month' => $prevMonthStats,
            'active_orders' => $active,
            'new_orders' => (int)Db::value("SELECT COUNT(*) FROM orders WHERE status = 'new'"),
            'customers_total' => (int)Db::value('SELECT COUNT(*) FROM users'),
            'customers_new_month' => (int)Db::value('SELECT COUNT(*) FROM users WHERE created_at >= ?', [$monthStart]),
            'status_today' => $statusCounts,
            'daily' => $daily,
            'monthly' => $monthly,
            'top_products' => array_map(static fn($t) => ['product_id' => $t['product_id'] ? (int)$t['product_id'] : null, 'name' => $t['name'], 'qty' => (int)$t['qty'], 'revenue' => (int)$t['revenue']], $top),
            'payment_mix' => array_map(static fn($p) => ['method' => $p['method'], 'orders' => (int)$p['orders'], 'revenue' => (int)$p['revenue']], $payMix),
            'recent_orders' => array_map(static fn($o) => [
                'id' => (int)$o['id'], 'code' => $o['code'], 'customer_name' => $o['customer_name'], 'total' => (int)$o['total'],
                'status' => $o['status'], 'status_label' => OrderService::STATUS_LABELS[$o['status']], 'order_type' => $o['order_type'],
                'payment_method' => $o['payment_method'], 'created_at' => $o['created_at'],
            ], $recent),
        ];
    }
}
