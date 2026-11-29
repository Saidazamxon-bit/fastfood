<?php
/**
 * Generates database/demo_orders.sql — ~60 days of realistic demo orders for the admin dashboard.
 * Dates are relative to import time (NOW() - INTERVAL ...), so the dashboard always looks alive.
 * Usage: php backend/api/bin/generate-demo-orders.php > database/demo_orders.sql
 */
declare(strict_types=1);

mt_srand(20261127);

$products = [ // id => [name, price]
    1 => ['Classic Philly Cheesesteak', 58000], 2 => ['Chicken Cheesesteak', 52000], 3 => ['Spicy Jalapeño Cheesesteak', 59000],
    4 => ['Double Patty Burger', 52000], 5 => ['Smash Burger', 45000], 6 => ['Cheeseburger', 36000],
    7 => ['Grilled Chicken Burger', 39000], 8 => ['BBQ Bacon Burger', 48000], 9 => ['Klassik hot-dog', 22000],
    10 => ['Hot-dog XL', 29000], 11 => ['Kartoshka fri', 16000], 12 => ['Nagetslar (9 dona)', 27000],
    13 => ['Tovuq qanotchalari (6 dona)', 32000], 14 => ['Piyoz halqalari', 18000], 15 => ['Coca-Cola 0.5 L', 9000],
    16 => ['Apelsin sharbati', 18000], 17 => ['Shokoladli milkshake', 24000], 18 => ['Pishloqli sous', 5000],
    21 => ['Cheesesteak kombo', 75000], 22 => ['Burger kombo', 55000], 23 => ['Do\'stlar kombosi', 269000],
];
$weights = [1 => 16, 2 => 9, 3 => 5, 4 => 8, 5 => 7, 6 => 7, 7 => 4, 8 => 3, 9 => 3, 10 => 2,
    11 => 15, 12 => 5, 13 => 6, 14 => 3, 15 => 14, 16 => 3, 17 => 5, 18 => 6, 21 => 10, 22 => 6, 23 => 2];
$names = ['Aziza Karimova', 'Jasur Toshmatov', 'Madina Yusupova', 'Sardor Aliyev', 'Bekzod Rahimov', 'Dilnoza Ergasheva',
    'Otabek Nurmatov', 'Kamola Saidova', 'Javohir Qodirov', 'Nilufar Xasanova', 'Shoxrux Umarov', 'Malika Abdullayeva'];
$userPhones = [1 => '+998901234567', 2 => '+998935551122', 3 => '+998977778899', 4 => '+998946667788'];
$streets = ['Amir Temur ko\'chasi', 'Shota Rustaveli ko\'chasi', 'Bobur ko\'chasi', 'Mustaqillik shoh ko\'chasi', 'Navoiy ko\'chasi',
    'Chilonzor 9-kvartal', 'Yunusobod 4-mavze', 'Mirzo Ulug\'bek ko\'chasi', 'Buyuk Ipak Yo\'li', 'Labzak ko\'chasi'];
$alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

$pick = static function (array $weights): int {
    $sum = array_sum($weights);
    $r = mt_rand(1, $sum);
    foreach ($weights as $id => $w) {
        if (($r -= $w) <= 0) return $id;
    }
    return array_key_first($weights);
};
$q = static fn(?string $s): string => $s === null ? 'NULL' : "'" . str_replace(["\\", "'"], ["\\\\", "''"], $s) . "'";

echo "-- Demo orders (generated). Import AFTER schema.sql and seed.sql.\nSET NAMES utf8mb4;\n\n";
$codes = [];
$days = 60;
for ($day = $days; $day >= 0; $day--) {
    $dow = (int)date('N', strtotime("-$day days"));
    $count = mt_rand(9, 16) + ($dow >= 5 ? mt_rand(4, 9) : 0) + intdiv($days - $day, 12);
    if ($day === 0) {
        $count = 7;
    }
    for ($n = 0; $n < $count; $n++) {
        $hour = [11, 12, 13, 13, 14, 18, 19, 19, 20, 20, 21, 22][mt_rand(0, 11)];
        $minutesAgo = $day * 1440 + (int)(((24 - $hour) * 60) - mt_rand(0, 59)) - 0;
        if ($day === 0) {
            $minutesAgo = [5, 12, 22, 41, 58, 130, 210][$n];
        }
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) $code .= $alphabet[mt_rand(0, 31)];
        } while (isset($codes[$code]));
        $codes[$code] = true;

        $userId = mt_rand(1, 100) <= 35 ? mt_rand(1, 4) : null;
        $name = $userId ? ['Aziza Karimova', 'Jasur Toshmatov', 'Madina Yusupova', 'Sardor Aliyev'][$userId - 1] : $names[mt_rand(4, 11)];
        $phone = $userId ? $userPhones[$userId] : '+9989' . mt_rand(0, 9) . mt_rand(1000000, 9999999);
        $type = mt_rand(1, 100) <= 78 ? 'delivery' : 'pickup';

        $lines = [];
        $nLines = mt_rand(1, 4);
        for ($l = 0; $l < $nLines; $l++) {
            $pid = $pick($weights);
            $qty = $pid === 23 ? 1 : (mt_rand(1, 100) <= 75 ? 1 : mt_rand(2, 3));
            $lines[$pid] = ($lines[$pid] ?? 0) + $qty;
        }
        $subtotal = 0;
        foreach ($lines as $pid => $qty) $subtotal += $products[$pid][1] * $qty;

        $fee = $type === 'delivery' ? ($subtotal >= 150000 ? 0 : 10000 + 2000 * mt_rand(0, 5)) : 0;
        $discount = 0;
        $promo = 'NULL';
        if (mt_rand(1, 100) <= 8 && $subtotal >= 100000) {
            $discount = 10000;
            $promo = "'KOMBO10'";
        }
        $total = $subtotal - $discount + $fee;
        $bonusEarned = $userId ? intdiv(($subtotal - $discount) * 5, 100) : 0;
        $pm = ['cash', 'cash', 'cash', 'card_courier', 'card_courier'][mt_rand(0, 4)];

        // status depends on age
        if ($day > 0 || $minutesAgo > 90) {
            $status = mt_rand(1, 100) <= 5 ? 'cancelled' : 'delivered';
        } else {
            $status = $minutesAgo < 15 ? 'new' : ($minutesAgo < 35 ? 'preparing' : ($minutesAgo < 50 ? 'handed_to_courier' : 'on_the_way'));
            if ($type === 'pickup' && in_array($status, ['handed_to_courier', 'on_the_way'], true)) $status = 'preparing';
        }
        $payStatus = $status === 'delivered' ? 'paid' : ($status === 'cancelled' ? 'unpaid' : 'unpaid');
        $addr = $type === 'delivery' ? 'Toshkent, ' . $streets[mt_rand(0, 9)] . ' ' . mt_rand(1, 120) : null;
        $lat = $type === 'delivery' ? number_format(41.3111 + mt_rand(-400, 400) / 10000, 7, '.', '') : 'NULL';
        $lng = $type === 'delivery' ? number_format(69.2797 + mt_rand(-500, 500) / 10000, 7, '.', '') : 'NULL';
        $created = "NOW() - INTERVAL $minutesAgo MINUTE";

        printf(
            "INSERT INTO orders (code, access_token, user_id, customer_name, customer_phone, order_type, address, lat, lng, subtotal, discount, delivery_fee, total, bonus_earned, promo_code, payment_method, payment_status, status, cancel_reason, created_at) VALUES ('%s', '%s', %s, %s, '%s', '%s', %s, %s, %s, %d, %d, %d, %d, %d, %s, '%s', '%s', '%s', %s, %s);\n",
            $code, bin2hex(random_bytes(16)), $userId ?? 'NULL', $q($name), $phone, $type, $q($addr), $lat, $lng,
            $subtotal, $discount, $fee, $total, $bonusEarned, $promo, $pm, $payStatus, $status,
            $status === 'cancelled' ? "'Mijoz telefonni ko''tarmadi'" : 'NULL', $created
        );
        echo "SET @o = LAST_INSERT_ID();\n";
        $vals = [];
        foreach ($lines as $pid => $qty) {
            $price = $products[$pid][1];
            $vals[] = sprintf("(@o, %d, %s, NULL, '{\"extras\":[]}', %d, %d, %d)", $pid, $q($products[$pid][0]), $price, $qty, $price * $qty);
        }
        echo 'INSERT INTO order_items (order_id, product_id, product_name, product_image, options_json, unit_price, quantity, line_total) VALUES ' . implode(', ', $vals) . ";\n";
        $hist = ["(@o, 'new', 'Buyurtma qabul qilindi', $created)"];
        $flow = $status === 'cancelled' ? ['cancelled'] : array_slice(['preparing', 'handed_to_courier', 'on_the_way', 'delivered'], 0,
            ['new' => 0, 'preparing' => 1, 'handed_to_courier' => 2, 'on_the_way' => 3, 'delivered' => 4][$status]);
        if ($type === 'pickup' && $status === 'delivered') $flow = ['preparing', 'delivered'];
        $t = $minutesAgo;
        foreach ($flow as $s) {
            $t = max(0, $t - mt_rand(8, 15));
            $hist[] = "(@o, '$s', NULL, NOW() - INTERVAL $t MINUTE)";
        }
        echo 'INSERT INTO order_status_history (order_id, status, note, created_at) VALUES ' . implode(', ', $hist) . ";\n";
    }
}
echo "\n-- Pre-fill product image snapshots from catalog\nUPDATE order_items oi JOIN products p ON p.id = oi.product_id SET oi.product_image = p.image WHERE oi.product_image IS NULL;\n";
