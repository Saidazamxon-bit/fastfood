-- Demo data for FastFood platform
SET NAMES utf8mb4;

-- Admin: admin@fastfood.uz / Admin12345  (CHANGE AFTER FIRST LOGIN!)
INSERT INTO admins (name, email, password_hash, role) VALUES
('Bosh administrator', 'admin@fastfood.uz', '$2y$10$JzKJI3o1EeMoZR7WF1s3O.8rMm0Psb1C0V180CWu9a.UTNA1T3Boy', 'owner');

-- Demo customer: +998901234567 / Demo12345
INSERT INTO users (id, name, phone, email, password_hash, bonus_balance) VALUES
(1, 'Aziza Karimova', '+998901234567', 'aziza@example.com', '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 12500),
(2, 'Jasur Toshmatov', '+998935551122', NULL, '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 4300),
(3, 'Madina Yusupova', '+998977778899', NULL, '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 0),
(4, 'Sardor Aliyev', '+998946667788', NULL, '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 8900);

INSERT INTO addresses (user_id, label, address, details, lat, lng, is_default) VALUES
(1, 'Uy', 'Toshkent, Yunusobod tumani, Amir Temur ko''chasi 107', '2-podyezd, 5-qavat, 24-xonadon', 41.3383000, 69.2853000, 1),
(1, 'Ish', 'Toshkent, Mirobod tumani, Shahrisabz ko''chasi 5', '3-qavat, ofis 310', 41.3035000, 69.2766000, 0);

INSERT INTO categories (id, name, slug, icon, sort_order) VALUES
(1, 'Burger', 'burger', '🍔', 1),
(2, 'Lavash', 'lavash', '🌯', 2),
(3, 'Pizza', 'pizza', '🍕', 3),
(4, 'Hot-dog', 'hot-dog', '🌭', 4),
(5, 'Fri va snacks', 'snacks', '🍟', 5),
(6, 'Ichimliklar', 'drinks', '🥤', 6),
(7, 'Souslar', 'sauces', '🥫', 7),
(8, 'Kombo', 'combo', '🍱', 8);

INSERT INTO products (id, category_id, name, slug, short_description, description, ingredients, price, old_price, image, weight, calories, rating, rating_count, sold_count, is_popular, is_new, sort_order) VALUES
(1, 1, 'Double Patty Burger', 'double-patty-burger', 'Ikki qavat mol go''shti, eritilgan cheddar', 'Ikki qavat grilda pishirilgan mol go''shti kotleti, kunjutli yumshoq bulochka orasida. Kotletlar orasida eritilgan cheddar, maxsus sous, yangi salat bargi, pomidor va piyoz. Haqiqiy burger ishqibozlari uchun.', '["Mol go''shti kotleti x2","Cheddar pishlog''i","Salat bargi","Pomidor","Piyoz","Maxsus sous","Kunjutli bulochka"]', 52000, 58000, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900&q=80&auto=format&fit=crop', '380 g', 860, 4.9, 1284, 3420, 1, 0, 1),
(2, 1, 'Cheeseburger', 'cheeseburger', 'Klassik — mol go''shti va cheddar', 'Shirali mol go''shti kotleti, ikki bo''lak cheddar pishlog''i, tuzlangan bodring, ketchup va xantal. Oddiy, ammo mukammal.', '["Mol go''shti kotleti","Cheddar x2","Tuzlangan bodring","Ketchup","Xantal","Bulochka"]', 36000, NULL, 'https://images.unsplash.com/photo-1550547660-d9450f859349?w=900&q=80&auto=format&fit=crop', '240 g', 540, 4.8, 932, 2810, 1, 0, 2),
(3, 1, 'Grilled Chicken Burger', 'grilled-chicken-burger', 'Grilda pishgan tovuq filesi', 'Marinadlangan tovuq filesi grilda, yangi salat, pomidor, qizil piyoz va yengil chesnokli sous bilan.', '["Tovuq filesi","Salat","Pomidor","Qizil piyoz","Chesnokli sous","Bulochka"]', 39000, NULL, 'https://images.unsplash.com/photo-1553979459-d2229ba7433b?w=900&q=80&auto=format&fit=crop', '280 g', 520, 4.7, 611, 1740, 1, 0, 3),
(4, 1, 'BBQ Bacon Burger', 'bbq-bacon-burger', 'Qarsildoq bekon va BBQ sous', 'Mol go''shti kotleti, qarsildoq kurka bekoni, karamellangan piyoz, cheddar va dudlangan BBQ sous.', '["Mol go''shti kotleti","Kurka bekoni","Karamel piyoz","Cheddar","BBQ sous"]', 48000, NULL, 'https://images.unsplash.com/photo-1594212699903-ec8a3eca50f5?w=900&q=80&auto=format&fit=crop', '320 g', 780, 4.8, 402, 1210, 0, 1, 4),

(5, 2, 'Lavash klassik', 'lavash-klassik', 'Mol go''shti, fri va maxsus sous', 'Yupqa lavash ichida mayda to''g''ralgan mol go''shti, kartoshka fri, pomidor, bodring va firmaviy sous.', '["Lavash","Mol go''shti","Kartoshka fri","Pomidor","Bodring","Firmaviy sous"]', 34000, NULL, 'https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=900&q=80&auto=format&fit=crop', '350 g', 690, 4.9, 2140, 5230, 1, 0, 1),
(6, 2, 'Tovuqli lavash', 'tovuqli-lavash', 'Tovuq go''shti va chesnokli sous', 'Grilda pishgan tovuq, yangi sabzavotlar, kartoshka fri va chesnokli sous.', '["Lavash","Tovuq go''shti","Kartoshka fri","Pomidor","Bodring","Chesnokli sous"]', 31000, NULL, 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=900&q=80&auto=format&fit=crop', '330 g', 610, 4.8, 1320, 3900, 1, 0, 2),
(7, 2, 'Pishloqli lavash', 'pishloqli-lavash', 'Ikki karra pishloq bilan', 'Mol go''shti, mozzarella va cheddar pishlog''i, achchiq jalapeno — pishloq ishqibozlari uchun.', '["Lavash","Mol go''shti","Mozzarella","Cheddar","Jalapeno","Sous"]', 38000, NULL, 'https://images.unsplash.com/photo-1561651188-d207bbec4ec3?w=900&q=80&auto=format&fit=crop', '370 g', 760, 4.7, 588, 1480, 0, 1, 3),

(8, 3, 'Pepperoni', 'pepperoni', 'Pepperoni kolbasasi va mozzarella', 'Yupqa xamir, pomidor sousi, ko''p mozzarella va achchiqroq pepperoni.', '["Xamir","Pomidor sousi","Mozzarella","Pepperoni"]', 69000, NULL, 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=900&q=80&auto=format&fit=crop', '25 sm', 980, 4.9, 870, 2050, 1, 0, 1),
(9, 3, 'Margarita', 'margarita', 'Pomidor, mozzarella, rayhon', 'Klassik italyan pitsasi: pomidor sousi, mozzarella va yangi rayhon.', '["Xamir","Pomidor sousi","Mozzarella","Rayhon"]', 59000, NULL, 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=900&q=80&auto=format&fit=crop', '25 sm', 820, 4.7, 455, 1190, 0, 0, 2),
(10, 3, 'Go''shtli pizza', 'goshtli-pizza', 'To''rt xil go''sht', 'Mol go''shti, tovuq, pepperoni va kurka bekoni, mozzarella va BBQ sous.', '["Xamir","BBQ sous","Mol go''shti","Tovuq","Pepperoni","Bekon","Mozzarella"]', 79000, 85000, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=900&q=80&auto=format&fit=crop', '25 sm', 1120, 4.8, 390, 940, 0, 1, 3),

(11, 4, 'Klassik hot-dog', 'klassik-hot-dog', 'Sosiska, ketchup, xantal', 'Yumshoq bulochka, grilda pishirilgan sosiska, ketchup, xantal va qovurilgan piyoz.', '["Bulochka","Sosiska","Ketchup","Xantal","Qovurilgan piyoz"]', 22000, NULL, 'https://images.unsplash.com/photo-1541214113241-21578d2d9b62?w=900&q=80&auto=format&fit=crop', '200 g', 420, 4.6, 640, 2100, 0, 0, 1),
(12, 4, 'Hot-dog XL', 'hot-dog-xl', 'Katta sosiska va pishloq', 'Uzun bulochka, ikki sosiska, cheddar sousi, tuzlangan bodring va qarsildoq piyoz.', '["Uzun bulochka","Sosiska x2","Pishloq sousi","Bodring","Qarsildoq piyoz"]', 29000, NULL, 'https://images.unsplash.com/photo-1612392062631-94b7f6d6c5a7?w=900&q=80&auto=format&fit=crop', '300 g', 610, 4.7, 310, 980, 0, 1, 2),

(13, 5, 'Kartoshka fri', 'kartoshka-fri', 'Qarsildoq, oltin rang', 'Tashqarisi qarsildoq, ichi yumshoq kartoshka fri, dengiz tuzi bilan.', '["Kartoshka","Dengiz tuzi"]', 16000, NULL, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=900&q=80&auto=format&fit=crop', '150 g', 380, 4.8, 2310, 6100, 1, 0, 1),
(14, 5, 'Nagetslar (9 dona)', 'nagets-9', 'Tovuq filesidan', 'Mayin tovuq filesidan tayyorlangan qarsildoq nagetslar. Sous alohida tanlanadi.', '["Tovuq filesi","Panirovka"]', 27000, NULL, 'https://images.unsplash.com/photo-1562967914-608f82629710?w=900&q=80&auto=format&fit=crop', '180 g', 470, 4.8, 980, 2700, 1, 0, 2),
(15, 5, 'Piyoz halqalari', 'piyoz-halqalari', 'Pivo xamirida', 'Qarsildoq piyoz halqalari, yengil va mazali gazak.', '["Piyoz","Xamir"]', 18000, NULL, 'https://images.unsplash.com/photo-1639024471283-03518883512d?w=900&q=80&auto=format&fit=crop', '150 g', 410, 4.6, 260, 760, 0, 0, 3),

(16, 6, 'Coca-Cola 0.5 L', 'coca-cola', 'Muzdek', 'Klassik gazlangan ichimlik.', '[]', 9000, NULL, 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=900&q=80&auto=format&fit=crop', '0.5 L', 210, 4.9, 1500, 7200, 0, 0, 1),
(17, 6, 'Apelsin sharbati', 'apelsin-sharbati', 'Yangi siqilgan', 'Yangi siqilgan apelsin sharbati, shakarsiz.', '["Apelsin"]', 18000, NULL, 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=900&q=80&auto=format&fit=crop', '0.4 L', 170, 4.8, 420, 1300, 0, 0, 2),
(18, 6, 'Shokoladli milkshake', 'milkshake-shokolad', 'Muzqaymoq va shokolad', 'Qaymoqli vanil muzqaymoq, belgiyan shokoladi va ko''pirtirilgan qaymoq.', '["Sut","Muzqaymoq","Shokolad","Qaymoq"]', 24000, NULL, 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=900&q=80&auto=format&fit=crop', '0.4 L', 520, 4.9, 610, 1650, 1, 1, 3),

(19, 7, 'Pishloqli sous', 'pishloqli-sous', 'Cheddar asosida', 'Issiq cheddar sousi — fri va nagetslar uchun ideal.', '["Cheddar","Qaymoq"]', 5000, NULL, 'https://images.unsplash.com/photo-1472476443507-c7a5948772fc?w=900&q=80&auto=format&fit=crop', '50 g', 140, 4.8, 380, 2900, 0, 0, 1),
(20, 7, 'Chesnokli sous', 'chesnokli-sous', 'Firmaviy retsept', 'Yumshoq chesnokli sous, ko''katlar bilan.', '["Mayonez","Chesnok","Ukrop"]', 4000, NULL, 'https://images.unsplash.com/photo-1585325701165-351af916e581?w=900&q=80&auto=format&fit=crop', '50 g', 160, 4.7, 290, 2400, 0, 0, 2),
(21, 7, 'BBQ sous', 'bbq-sous', 'Dudlangan ta''m', 'Shirin-dudlangan barbekyu sousi.', '["Pomidor","Shakarqamish","Ziravorlar"]', 4000, NULL, 'https://images.unsplash.com/photo-1607330289024-1535c6b4e1c1?w=900&q=80&auto=format&fit=crop', '50 g', 90, 4.6, 150, 1600, 0, 0, 3),

(22, 8, 'Burger kombo', 'burger-kombo', 'Cheeseburger + fri + ichimlik', 'Cheeseburger, o''rtacha kartoshka fri, 0.5 L ichimlik va sous. Tejamkor tushlik.', '["Cheeseburger","Kartoshka fri","Coca-Cola 0.5 L","Sous"]', 55000, 63000, 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=900&q=80&auto=format&fit=crop', '650 g', 1150, 4.9, 1730, 4100, 1, 0, 1),
(23, 8, 'Do''stlar kombosi', 'dostlar-kombosi', '4 kishilik to''plam', '2 ta Double Patty Burger, 2 ta lavash, 2 ta katta fri, 9 dona nagets, 4 ta ichimlik va 4 ta sous.', '["Double Patty Burger x2","Lavash x2","Fri x2","Nagets 9 dona","Ichimlik x4","Sous x4"]', 239000, 275000, 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=900&q=80&auto=format&fit=crop', '2.4 kg', 4800, 4.9, 520, 830, 1, 1, 2);

-- Sizes / extras / sauces
-- Burgers
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'size' type, 'Standart' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'size', 'Katta (+50%)', 14000, 0, 2 UNION ALL
  SELECT 'extra', 'Cheddar pishlog''i', 5000, 0, 1 UNION ALL
  SELECT 'extra', 'Kurka bekoni', 8000, 0, 2 UNION ALL
  SELECT 'extra', 'Qo''shimcha kotlet', 16000, 0, 3 UNION ALL
  SELECT 'extra', 'Jalapeno', 4000, 0, 4 UNION ALL
  SELECT 'extra', 'Tuxum', 4000, 0, 5 UNION ALL
  SELECT 'sauce', 'Ketchup', 0, 1, 1 UNION ALL
  SELECT 'sauce', 'Chesnokli', 0, 0, 2 UNION ALL
  SELECT 'sauce', 'BBQ', 2000, 0, 3 UNION ALL
  SELECT 'sauce', 'Pishloqli', 3000, 0, 4
) o
WHERE p.category_id = 1;

-- Lavash
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'size' type, 'Standart' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'size', 'Katta', 10000, 0, 2 UNION ALL
  SELECT 'extra', 'Pishloq', 5000, 0, 1 UNION ALL
  SELECT 'extra', 'Qo''shimcha go''sht', 12000, 0, 2 UNION ALL
  SELECT 'extra', 'Jalapeno', 4000, 0, 3 UNION ALL
  SELECT 'sauce', 'Firmaviy', 0, 1, 1 UNION ALL
  SELECT 'sauce', 'Achchiq', 0, 0, 2 UNION ALL
  SELECT 'sauce', 'Pishloqli', 3000, 0, 3
) o
WHERE p.category_id = 2;

-- Pizza
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'size' type, '25 sm' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'size', '30 sm', 20000, 0, 2 UNION ALL
  SELECT 'size', '35 sm', 38000, 0, 3 UNION ALL
  SELECT 'extra', 'Qo''shimcha mozzarella', 9000, 0, 1 UNION ALL
  SELECT 'extra', 'Qo''ziqorin', 6000, 0, 2 UNION ALL
  SELECT 'extra', 'Pishloqli bort', 15000, 0, 3 UNION ALL
  SELECT 'sauce', 'Sous kerak emas', 0, 1, 1 UNION ALL
  SELECT 'sauce', 'Ranch', 3000, 0, 2 UNION ALL
  SELECT 'sauce', 'Chesnokli', 3000, 0, 3
) o
WHERE p.category_id = 3;

-- Hot-dog
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'extra' type, 'Pishloq' name, 4000 price, 0 is_default, 1 sort_order UNION ALL
  SELECT 'extra', 'Jalapeno', 3000, 0, 2 UNION ALL
  SELECT 'sauce', 'Ketchup + xantal', 0, 1, 1 UNION ALL
  SELECT 'sauce', 'Pishloqli', 3000, 0, 2
) o
WHERE p.category_id = 4;

-- Fries & snacks
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'size' type, 'O''rtacha' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'size', 'Katta', 6000, 0, 2 UNION ALL
  SELECT 'sauce', 'Ketchup', 0, 1, 1 UNION ALL
  SELECT 'sauce', 'Pishloqli', 3000, 0, 2 UNION ALL
  SELECT 'sauce', 'BBQ', 2000, 0, 3
) o
WHERE p.category_id = 5;

-- Drinks
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, 'size', o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'Standart' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'Katta', 5000, 0, 2
) o
WHERE p.category_id = 6;

-- Combo
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order) VALUES
(22, 'sauce', 'Ketchup', 0, 1, 1), (22, 'sauce', 'Pishloqli', 0, 0, 2), (22, 'sauce', 'Chesnokli', 0, 0, 3),
(22, 'extra', 'Fri o''rniga nagets', 8000, 0, 1), (22, 'extra', 'Milkshake bilan', 12000, 0, 2);

INSERT INTO banners (title, subtitle, badge, image, link, bg_color, sort_order) VALUES
('Burger kombo — 55 000 so''m', 'Cheeseburger, fri va ichimlik. Har kuni 11:00 dan 16:00 gacha', '-13%', 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?w=900&q=80&auto=format&fit=crop', '/product/burger-kombo', '#111111', 1),
('Birinchi buyurtmaga 20% chegirma', 'Promo-kod: SALOM20 — savatchada kiriting', 'PROMO', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=900&q=80&auto=format&fit=crop', '/menu', '#E11D2E', 2),
('150 000 so''mdan bepul yetkazish', 'Shahar bo''ylab 30–40 daqiqada', 'BEPUL', 'https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=900&q=80&auto=format&fit=crop', '/menu?category=combo', '#F97316', 3);

INSERT INTO promo_codes (code, description, type, value, min_order, max_discount, usage_limit, per_user_limit, is_active) VALUES
('SALOM20', 'Birinchi buyurtma uchun 20% chegirma', 'percent', 20, 50000, 40000, 1000, 1, 1),
('BEPUL', 'Bepul yetkazib berish', 'free_delivery', 0, 60000, NULL, NULL, NULL, 1),
('KOMBO10', '10 000 so''m chegirma', 'fixed', 10000, 100000, NULL, 500, 3, 1);

INSERT INTO settings (`key`, `value`) VALUES
('restaurant_name', 'FastFood'),
('restaurant_phone', '+998 71 200 00 00'),
('restaurant_address', 'Toshkent, Amir Temur shoh ko''chasi 15'),
('restaurant_about', 'FastFood — 2015 yildan beri Toshkentda. Har bir burger buyurtmadan so''ng yangi tayyorlanadi: mahalliy fermer go''shti, har kuni yopilgan bulochkalar va firmaviy souslar.'),
('restaurant_lat', '41.3111'),
('restaurant_lng', '69.2797'),
('delivery_enabled', '1'),
('pickup_enabled', '1'),
('delivery_base_fee', '10000'),
('delivery_free_radius_km', '3'),
('delivery_per_km', '2000'),
('delivery_max_km', '20'),
('free_delivery_from', '150000'),
('min_order_amount', '30000'),
('delivery_time_min', '30'),
('delivery_time_max', '45'),
('bonus_percent', '5'),
('bonus_max_spend_percent', '30'),
('accepting_orders', '1'),
('working_hours', '{"mon":{"open":"09:00","close":"23:59","closed":false},"tue":{"open":"09:00","close":"23:59","closed":false},"wed":{"open":"09:00","close":"23:59","closed":false},"thu":{"open":"09:00","close":"23:59","closed":false},"fri":{"open":"09:00","close":"23:59","closed":false},"sat":{"open":"10:00","close":"02:00","closed":false},"sun":{"open":"10:00","close":"02:00","closed":false}}');
