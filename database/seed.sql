-- Demo data for Appetit — Cheesesteak & Burgers
SET NAMES utf8mb4;

-- Admin: admin@appetit.uz / Admin12345  (CHANGE AFTER FIRST LOGIN!)
INSERT INTO admins (name, email, password_hash, role) VALUES
('Bosh administrator', 'admin@appetit.uz', '$2y$10$JzKJI3o1EeMoZR7WF1s3O.8rMm0Psb1C0V180CWu9a.UTNA1T3Boy', 'owner');

-- Demo customer: +998901234567 / Demo12345
INSERT INTO users (id, name, phone, email, password_hash, bonus_balance) VALUES
(1, 'Aziza Karimova', '+998901234567', 'aziza@example.com', '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 12500),
(2, 'Jasur Toshmatov', '+998935551122', NULL, '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 4300),
(3, 'Madina Yusupova', '+998977778899', NULL, '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 0),
(4, 'Sardor Aliyev', '+998946667788', NULL, '$2y$10$XmEi4SIj1xviCXdMb6ytB.OwyiBY8/P7aJ65wBMLyKc2dCMFyXVWO', 8900);

INSERT INTO addresses (user_id, label, address, details, lat, lng, is_default) VALUES
(1, 'Uy', 'Toshkent, Yunusobod tumani, Amir Temur ko''chasi 107', '2-podyezd, 5-qavat, 24-xonadon', 41.3383000, 69.2853000, 1),
(1, 'Ish', 'Toshkent, Mirobod tumani, Shahrisabz ko''chasi 5', '3-qavat, ofis 310', 41.3035000, 69.2766000, 0);

-- @catalog-begin (menu, options, banners — re-applied by CATALOG_VERSION without touching orders/customers)
INSERT INTO categories (id, name, slug, icon, sort_order) VALUES
(1, 'Sendvichlar', 'sendvich', '🥪', 4),
(2, 'Burgerlar', 'burger', '🍔', 1),
(3, 'Hot-dog', 'hot-dog', '🌭', 5),
(4, 'Fri va gazaklar', 'snacks', '🍟', 6),
(5, 'Ichimliklar', 'drinks', '🥤', 7),
(6, 'Souslar', 'sauces', '🥫', 9),
(7, 'Kombo', 'combo', '🍱', 8),
(8, 'Lavashlar', 'lavash', '🌯', 2),
(9, 'Pitsalar', 'pizza', '🍕', 3);

INSERT INTO products (id, category_id, name, slug, short_description, description, ingredients, price, old_price, image, weight, calories, rating, rating_count, sold_count, is_popular, is_new, sort_order) VALUES
(1, 1, 'Classic Philly Cheesesteak', 'classic-philly-cheesesteak', 'Yupqa mol go''shti, eritilgan pishloq, qovurilgan piyoz', 'Grilda qovurilgan yupqa to''g''ralgan mol go''shti, qovurilgan piyoz va bolgar qalampiri, ustidan mo''l eritilgan pishloq. Hammasi tashqarisi qarsildoq, ichi yumshoq bulochkada.', '["Mol go''shti","Eritilgan pishloq","Qovurilgan piyoz","Bolgar qalampiri","Firmaviy sous","Bulochka"]', 58000, 64000, '/img/menu/classic-cheesesteak.jpg', '320 g', 780, 4.9, 1840, 5120, 1, 0, 1),
(2, 1, 'Chicken Cheesesteak', 'chicken-cheesesteak', 'Tovuq filesi va ikki xil pishloq', 'Marinadlangan tovuq filesi grilda, qovurilgan piyoz, salat bargi, pomidor, cheddar va mozzarella. Yengilroq, lekin xuddi shunday to''yimli.', '["Tovuq filesi","Cheddar","Mozzarella","Qovurilgan piyoz","Salat","Pomidor","Bulochka"]', 52000, NULL, '/img/menu/chicken-cheesesteak.jpg', '300 g', 690, 4.8, 960, 2870, 1, 0, 2),
(3, 1, 'Spicy Jalapeño Cheesesteak', 'spicy-jalapeno-cheesesteak', 'Achchiq jalapeno va qalampirli sous', 'Klassik cheesesteak — lekin olovli: jalapeno, achchiq qalampirli sous va pepper jack pishlog''i. Achchiq ishqibozlari uchun.', '["Mol go''shti","Pepper jack pishlog''i","Jalapeno","Achchiq sous","Qovurilgan piyoz","Bulochka"]', 59000, NULL, '/img/menu/spicy-cheesesteak.jpg', '320 g', 810, 4.8, 520, 1310, 0, 1, 3),

(4, 2, 'Double Patty Burger', 'double-patty-burger', 'Ikki qavat mol go''shti, eritilgan cheddar', 'Ikki qavat grilda pishirilgan mol go''shti kotleti, kunjutli yumshoq bulochka orasida. Kotletlar orasida eritilgan cheddar, maxsus sous, yangi salat bargi, pomidor va piyoz.', '["Mol go''shti kotleti x2","Cheddar pishlog''i","Salat bargi","Pomidor","Piyoz","Maxsus sous","Kunjutli bulochka"]', 52000, 58000, '/img/menu/double-patty-burger.jpg', '380 g', 860, 4.9, 1284, 3420, 1, 0, 1),
(5, 2, 'Smash Burger', 'smash-burger', 'Qarsildoq qobiqli ikki smash-kotlet', 'Qizigan plitada bosib pishirilgan ikki yupqa kotlet — qarsildoq qobiq va shirali ichki qism. Amerika pishlog''i, tuzlangan bodring va firmaviy sous.', '["Smash-kotlet x2","Amerika pishlog''i","Tuzlangan bodring","Piyoz","Firmaviy sous","Brioche bulochka"]', 45000, NULL, '/img/menu/smash-burger.jpg', '290 g', 720, 4.9, 610, 1590, 1, 1, 2),
(6, 2, 'Cheeseburger', 'cheeseburger', 'Klassik — mol go''shti va cheddar', 'Shirali mol go''shti kotleti, ikki bo''lak cheddar pishlog''i, tuzlangan bodring, ketchup va xantal. Oddiy, ammo mukammal.', '["Mol go''shti kotleti","Cheddar x2","Tuzlangan bodring","Ketchup","Xantal","Bulochka"]', 36000, NULL, '/img/menu/cheeseburger.jpg', '240 g', 540, 4.8, 932, 2810, 1, 0, 3),
(7, 2, 'Grilled Chicken Burger', 'grilled-chicken-burger', 'Grilda pishgan tovuq filesi', 'Marinadlangan tovuq filesi grilda, yangi salat, pomidor, qizil piyoz va yengil chesnokli sous bilan.', '["Tovuq filesi","Salat","Pomidor","Qizil piyoz","Chesnokli sous","Bulochka"]', 39000, NULL, '/img/menu/grilled-chicken-burger.jpg', '280 g', 520, 4.7, 611, 1740, 0, 0, 4),
(8, 2, 'BBQ Bacon Burger', 'bbq-bacon-burger', 'Qarsildoq bekon va BBQ sous', 'Mol go''shti kotleti, qarsildoq kurka bekoni, karamellangan piyoz, cheddar va dudlangan BBQ sous.', '["Mol go''shti kotleti","Kurka bekoni","Karamel piyoz","Cheddar","BBQ sous"]', 48000, NULL, '/img/menu/bbq-bacon-burger.jpg', '320 g', 780, 4.8, 402, 1210, 0, 0, 5),

(9, 3, 'Klassik hot-dog', 'klassik-hot-dog', 'Sosiska, ketchup, xantal', 'Yumshoq bulochka, grilda pishirilgan sosiska, ketchup, xantal va qovurilgan piyoz.', '["Bulochka","Sosiska","Ketchup","Xantal","Qovurilgan piyoz"]', 22000, NULL, '/img/menu/klassik-hot-dog.jpg', '200 g', 420, 4.6, 640, 2100, 0, 0, 1),
(10, 3, 'Hot-dog XL', 'hot-dog-xl', 'Katta sosiska va pishloq', 'Uzun bulochka, ikki sosiska, cheddar sousi, tuzlangan bodring va qarsildoq piyoz.', '["Uzun bulochka","Sosiska x2","Pishloq sousi","Bodring","Qarsildoq piyoz"]', 29000, NULL, '/img/menu/hot-dog-xl.jpg', '300 g', 610, 4.7, 310, 980, 0, 1, 2),

(11, 4, 'Kartoshka fri', 'kartoshka-fri', 'Qarsildoq, oltin rang', 'Tashqarisi qarsildoq, ichi yumshoq kartoshka fri, dengiz tuzi bilan.', '["Kartoshka","Dengiz tuzi"]', 16000, NULL, '/img/menu/kartoshka-fri.jpg', '150 g', 380, 4.8, 2310, 6100, 1, 0, 1),
(12, 4, 'Nagetslar (9 dona)', 'nagets-9', 'Tovuq filesidan', 'Mayin tovuq filesidan tayyorlangan qarsildoq nagetslar. Sous alohida tanlanadi.', '["Tovuq filesi","Panirovka"]', 27000, NULL, '/img/menu/nagets-9.jpg', '180 g', 470, 4.8, 980, 2700, 0, 0, 2),
(13, 4, 'Tovuq qanotchalari (6 dona)', 'tovuq-qanotchalari', 'Achchiq-shirin glazurda', 'Qarsildoq qovurilgan tovuq qanotchalari, achchiq-shirin buffalo glazuri bilan. Pishloqli sous bilan juda mos.', '["Tovuq qanotchalari","Buffalo glazuri"]', 32000, NULL, '/img/menu/tovuq-qanotchalari.jpg', '250 g', 560, 4.8, 430, 1150, 1, 1, 3),
(14, 4, 'Piyoz halqalari', 'piyoz-halqalari', 'Pivo xamirida', 'Qarsildoq piyoz halqalari, yengil va mazali gazak.', '["Piyoz","Xamir"]', 18000, NULL, '/img/menu/piyoz-halqalari.jpg', '150 g', 410, 4.6, 260, 760, 0, 0, 4),

(15, 5, 'Coca-Cola 0.5 L', 'coca-cola', 'Muzdek', 'Klassik gazlangan ichimlik.', '[]', 9000, NULL, '/img/menu/coca-cola.jpg', '0.5 L', 210, 4.9, 1500, 7200, 0, 0, 1),
(16, 5, 'Apelsin sharbati', 'apelsin-sharbati', 'Yangi siqilgan', 'Yangi siqilgan apelsin sharbati, shakarsiz.', '["Apelsin"]', 18000, NULL, '/img/menu/apelsin-sharbati.jpg', '0.4 L', 170, 4.8, 420, 1300, 0, 0, 2),
(17, 5, 'Shokoladli milkshake', 'milkshake-shokolad', 'Muzqaymoq va shokolad', 'Qaymoqli vanil muzqaymoq, belgiyan shokoladi va ko''pirtirilgan qaymoq.', '["Sut","Muzqaymoq","Shokolad","Qaymoq"]', 24000, NULL, '/img/menu/milkshake-shokolad.jpg', '0.4 L', 520, 4.9, 610, 1650, 0, 1, 3),

(18, 6, 'Pishloqli sous', 'pishloqli-sous', 'Cheddar asosida', 'Issiq cheddar sousi — fri, qanotchalar va cheesesteak uchun ideal.', '["Cheddar","Qaymoq"]', 5000, NULL, '/img/menu/pishloqli-sous.jpg', '50 g', 140, 4.8, 380, 2900, 0, 0, 1),
(19, 6, 'Chesnokli sous', 'chesnokli-sous', 'Firmaviy retsept', 'Yumshoq chesnokli sous, ko''katlar bilan.', '["Mayonez","Chesnok","Ukrop"]', 4000, NULL, '/img/menu/chesnokli-sous.jpg', '50 g', 160, 4.7, 290, 2400, 0, 0, 2),
(20, 6, 'BBQ sous', 'bbq-sous', 'Dudlangan ta''m', 'Shirin-dudlangan barbekyu sousi.', '["Pomidor","Shakarqamish","Ziravorlar"]', 4000, NULL, '/img/menu/bbq-sous.jpg', '50 g', 90, 4.6, 150, 1600, 0, 0, 3),

(21, 7, 'Cheesesteak kombo', 'cheesesteak-kombo', 'Classic cheesesteak + fri + ichimlik', 'Classic Philly Cheesesteak, o''rtacha kartoshka fri, 0.5 L ichimlik va pishloqli sous. Eng ko''p buyurtma qilinadigan to''plam.', '["Classic Philly Cheesesteak","Kartoshka fri","Coca-Cola 0.5 L","Pishloqli sous"]', 75000, 86000, '/img/menu/cheesesteak-kombo.jpg', '750 g', 1350, 4.9, 1210, 3300, 1, 1, 1),
(22, 7, 'Burger kombo', 'burger-kombo', 'Cheeseburger + fri + ichimlik', 'Cheeseburger, o''rtacha kartoshka fri, 0.5 L ichimlik va sous. Tejamkor tushlik.', '["Cheeseburger","Kartoshka fri","Coca-Cola 0.5 L","Sous"]', 55000, 63000, '/img/menu/burger-kombo.jpg', '650 g', 1150, 4.9, 1730, 4100, 1, 0, 2),
(23, 7, 'Do''stlar kombosi', 'dostlar-kombosi', '4 kishilik to''plam', '2 ta Classic Cheesesteak, 2 ta Double Patty Burger, 2 ta katta fri, 6 dona qanotcha, 4 ta ichimlik va 4 ta sous.', '["Classic Cheesesteak x2","Double Patty Burger x2","Fri x2","Qanotchalar 6 dona","Ichimlik x4","Sous x4"]', 269000, 309000, '/img/menu/dostlar-kombosi.jpg', '2.6 kg', 5200, 4.9, 520, 830, 0, 1, 3),

(24, 8, 'Lavash klassik', 'lavash-klassik', 'Mol go''shti, fri va maxsus sous', 'Yupqa lavash ichida mayda to''g''ralgan mol go''shti, kartoshka fri, pomidor, bodring va firmaviy sous.', '["Lavash","Mol go''shti","Kartoshka fri","Pomidor","Bodring","Firmaviy sous"]', 34000, NULL, '/img/menu/lavash-klassik.jpg', '350 g', 690, 4.9, 2140, 5230, 1, 0, 1),
(25, 8, 'Tovuqli lavash', 'tovuqli-lavash', 'Tovuq go''shti va chesnokli sous', 'Grilda pishgan tovuq, yangi sabzavotlar, kartoshka fri va chesnokli sous.', '["Lavash","Tovuq go''shti","Kartoshka fri","Pomidor","Bodring","Chesnokli sous"]', 31000, NULL, '/img/menu/tovuqli-lavash.jpg', '330 g', 610, 4.8, 1320, 3900, 0, 0, 2),
(26, 8, 'Pishloqli lavash', 'pishloqli-lavash', 'Ikki karra pishloq bilan', 'Mol go''shti, mozzarella va cheddar pishlog''i, achchiq jalapeno — pishloq ishqibozlari uchun.', '["Lavash","Mol go''shti","Mozzarella","Cheddar","Jalapeno","Sous"]', 38000, NULL, '/img/menu/pishloqli-lavash.jpg', '370 g', 760, 4.7, 588, 1480, 0, 1, 3),
(27, 9, 'Pepperoni', 'pepperoni', 'Pepperoni kolbasasi va mozzarella', 'Yupqa xamir, pomidor sousi, ko''p mozzarella va achchiqroq pepperoni.', '["Xamir","Pomidor sousi","Mozzarella","Pepperoni"]', 69000, NULL, '/img/menu/pepperoni.jpg', '25 sm', 980, 4.9, 870, 2050, 1, 0, 1),
(28, 9, 'Margarita', 'margarita', 'Pomidor, mozzarella, rayhon', 'Klassik italyan pitsasi: pomidor sousi, mozzarella va yangi rayhon.', '["Xamir","Pomidor sousi","Mozzarella","Rayhon"]', 59000, NULL, '/img/menu/margarita.jpg', '25 sm', 820, 4.7, 455, 1190, 0, 0, 2),
(29, 9, 'Go''shtli pitsa', 'goshtli-pitsa', 'To''rt xil go''sht', 'Mol go''shti, tovuq, pepperoni va kurka bekoni, mozzarella va BBQ sous.', '["Xamir","BBQ sous","Mol go''shti","Tovuq","Pepperoni","Bekon","Mozzarella"]', 79000, 85000, '/img/menu/goshtli-pizza.jpg', '25 sm', 1120, 4.8, 390, 940, 0, 1, 3);

-- Sizes / extras / sauces
-- Cheesesteak
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'size' type, 'Standart (20 sm)' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'size', 'Katta (30 sm)', 18000, 0, 2 UNION ALL
  SELECT 'extra', 'Qo''shimcha go''sht', 15000, 0, 1 UNION ALL
  SELECT 'extra', 'Qo''shimcha pishloq', 6000, 0, 2 UNION ALL
  SELECT 'extra', 'Qo''ziqorin', 5000, 0, 3 UNION ALL
  SELECT 'extra', 'Karamel piyoz', 4000, 0, 4 UNION ALL
  SELECT 'extra', 'Jalapeno', 4000, 0, 5 UNION ALL
  SELECT 'sauce', 'Firmaviy', 0, 1, 1 UNION ALL
  SELECT 'sauce', 'Chesnokli', 0, 0, 2 UNION ALL
  SELECT 'sauce', 'Achchiq', 0, 0, 3 UNION ALL
  SELECT 'sauce', 'Pishloqli', 3000, 0, 4
) o
WHERE p.category_id = 1;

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
WHERE p.category_id = 2;

-- Hot-dog
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'extra' type, 'Pishloq' name, 4000 price, 0 is_default, 1 sort_order UNION ALL
  SELECT 'extra', 'Jalapeno', 3000, 0, 2 UNION ALL
  SELECT 'sauce', 'Ketchup + xantal', 0, 1, 1 UNION ALL
  SELECT 'sauce', 'Pishloqli', 3000, 0, 2
) o
WHERE p.category_id = 3;

-- Fries & onion rings: size + sauce
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'size' type, 'O''rtacha' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'size', 'Katta', 6000, 0, 2
) o
WHERE p.id IN (11, 14);

-- Snacks sauces
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, o.type, o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'sauce' type, 'Ketchup' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'sauce', 'Pishloqli', 3000, 0, 2 UNION ALL
  SELECT 'sauce', 'BBQ', 2000, 0, 3
) o
WHERE p.category_id = 4;

-- Drinks
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order)
SELECT p.id, 'size', o.name, o.price, o.is_default, o.sort_order FROM products p
JOIN (
  SELECT 'Standart' name, 0 price, 1 is_default, 1 sort_order UNION ALL
  SELECT 'Katta', 5000, 0, 2
) o
WHERE p.category_id = 5;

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
WHERE p.category_id = 8;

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
WHERE p.category_id = 9;

-- Combos
INSERT INTO product_options (product_id, type, name, price, is_default, sort_order) VALUES
(21, 'sauce', 'Pishloqli', 0, 1, 1), (21, 'sauce', 'Chesnokli', 0, 0, 2), (21, 'sauce', 'Achchiq', 0, 0, 3),
(21, 'extra', 'Katta fri', 6000, 0, 1), (21, 'extra', 'Milkshake bilan', 12000, 0, 2),
(22, 'sauce', 'Ketchup', 0, 1, 1), (22, 'sauce', 'Pishloqli', 0, 0, 2), (22, 'sauce', 'Chesnokli', 0, 0, 3),
(22, 'extra', 'Fri o''rniga nagets', 8000, 0, 1), (22, 'extra', 'Milkshake bilan', 12000, 0, 2);

INSERT INTO banners (title, subtitle, badge, image, link, bg_color, sort_order) VALUES
('Haqiqiy [Philly cheesesteak]', 'Yupqa mol go''shti, mo''l eritilgan pishloq va qarsildoq bulochka', 'HIT', '/img/menu/classic-cheesesteak.jpg', '/product/classic-philly-cheesesteak', '#151515', 1),
('Birinchi buyurtmaga [20% chegirma]', 'Promo-kod SALOM20 ni savatchada kiriting va darhol tejang', 'PROMO', '/img/menu/cheesesteak-kombo.jpg', '/menu', '#DB2B1C', 2),
('[Bepul yetkazish] 150 000 so''mdan', 'Kombo to''plamlarni buyurtma qiling — shahar bo''ylab 30–40 daqiqada', 'BEPUL', '/img/menu/banner-3.jpg', '/menu?category=combo', '#7A1A10', 3);

-- @catalog-end

INSERT INTO promo_codes (code, description, type, value, min_order, max_discount, usage_limit, per_user_limit, is_active) VALUES
('SALOM20', 'Birinchi buyurtma uchun 20% chegirma', 'percent', 20, 50000, 40000, 1000, 1, 1),
('BEPUL', 'Bepul yetkazib berish', 'free_delivery', 0, 60000, NULL, NULL, NULL, 1),
('KOMBO10', '10 000 so''m chegirma', 'fixed', 10000, 100000, NULL, 500, 3, 1);

INSERT INTO settings (`key`, `value`) VALUES
('restaurant_name', 'Appetit'),
('restaurant_phone', '+998 71 200 00 00'),
('restaurant_address', 'Toshkent, Amir Temur shoh ko''chasi 15'),
('restaurant_about', 'Appetit — Cheesesteak & Burgers. Har bir cheesesteak va burger buyurtmadan so''ng yangi tayyorlanadi: yupqa to''g''ralgan mol go''shti, mo''l eritilgan pishloq va har kuni yopiladigan bulochkalar.'),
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
