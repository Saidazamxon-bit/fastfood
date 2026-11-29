# Appetit — Cheesesteak & Burgers

**Appetit** (Cheesesteak & Burgers) restorani uchun to'liq ishlaydigan veb-platforma: mijozlar sayti (PWA), alohida admin panel, PHP REST API va MySQL baza. Oddiy **shared hosting**da ishlaydi — doimiy ishlaydigan Node.js server talab qilinmaydi.

| Qism | Texnologiya |
|---|---|
| Frontend | React 18, TypeScript, Tailwind CSS, Vite, PWA (Workbox) |
| Backend | PHP 8.2+ (frameworksiz, Composer shart emas), REST API |
| Baza | MySQL 5.7+ / 8.0 yoki MariaDB 10.4+ |
| Xarita | Leaflet + OpenStreetMap (API kalit kerak emas) |
| To'lov | Click (Prepare/Complete) va Payme (Merchant API) — tayyor integratsiya |

---

## Imkoniyatlar

**Mijozlar uchun**
- Bosh sahifa: hero, kategoriyalar, aksiyalar, mashhur, chegirmadagi va eng ko'p sotilgan taomlar, restoran haqida.
- Menyu: 7 kategoriya (Cheesesteak, Burger, Hot-dog, Fri va snacks, Ichimliklar, Souslar, Kombo), qidiruv, saralash.
- Mahsulot sahifasi: tarkib, hajm, qo'shimcha ingredientlar, sous, miqdor, yakuniy narx avtomatik hisoblanadi.
- Savatcha: miqdor, o'chirish, promo-kod, yetkazish narxi, bonus bilan to'lash, bepul yetkazishgacha qolgan summa.
- Buyurtma: ism/telefon, xaritadan manzil (qidiruv, "mening joylashuvim"), yetkazish yoki olib ketish, to'lov turi.
- Buyurtmani kuzatish: 5 bosqich (qabul qilindi → tayyorlanmoqda → kuryerga berildi → yo'lda → yetkazildi), avtomatik yangilanadi.
- Shaxsiy kabinet: profil, buyurtmalar tarixi, sevimlilar, bonuslar (keshbek), saqlangan manzillar.
- Mehmon sifatida ham buyurtma berish mumkin; buyurtma kod + telefon orqali topiladi.

**Admin panel** (`/admin`)
- Dashboard: bugungi/oylik savdo, o'rtacha chek, kunlik (30 kun) va oylik (12 oy) grafik, top mahsulotlar, to'lov usullari.
- Buyurtmalar: filtr, qidiruv, holatni o'zgartirish, yangi buyurtma kelganda ovozli signal.
- Mahsulotlar: qo'shish/tahrirlash/o'chirish, jadvalda tezkor narx tahriri, rasm yuklash, hajm/qo'shimcha/sous variantlari.
- Kategoriyalar, aksiya bannerlari, promo-kodlar (foiz / summa / bepul yetkazish, limitlar, muddat).
- Mijozlar ro'yxati: bloklash, bonusni qo'lda o'zgartirish.
- Sozlamalar: restoran ma'lumoti, yetkazish narxi (masofaga qarab), minimal buyurtma, ish vaqti, buyurtma qabulini to'xtatish, bonus foizi, xodimlar va rollar.

**Rollar:** `owner` (hammasi + xodimlar), `manager` (hammasi), `operator` (faqat dashboard va buyurtmalar).

**Mobil (PWA):** Android'da o'rnatish tugmasi, iPhone uchun "Bosh ekranga qo'shish" yo'riqnomasi, pastki navigatsiya, internet uzilsa menyu keshdan ko'rsatiladi, yangi versiya chiqsa "Yangilash" taklifi.

---

## Xavfsizlik

- **Narxlar faqat serverda hisoblanadi.** Brauzer faqat mahsulot ID, variant ID va miqdorni yuboradi; narx, chegirma, yetkazish va bonus backend'da qayta hisoblanadi. Mijoz ko'rgan summa o'zgargan bo'lsa (`expected_total`), buyurtma rad etiladi va yangi summa ko'rsatiladi.
- Variantlar faqat o'sha mahsulotga tegishli bo'lsa qabul qilinadi; miqdor 1–50.
- Barcha SQL so'rovlar prepared statement orqali.
- Parollar `password_hash` (bcrypt); tokenlar bazada faqat SHA-256 xeshi sifatida saqlanadi.
- Login, ro'yxatdan o'tish, buyurtma va kuzatish uchun bazaga asoslangan rate-limit.
- Rasm yuklash: MIME tekshiruvi, GD orqali qayta kodlash (metadata va yashirin kod olib tashlanadi), tasodifiy fayl nomi, `uploads/` papkada PHP bajarilmaydi.
- `config.php`, `src/`, `bin/` veb orqali yopiq.
- Bonusni ikki marta sarflashning oldi olinadi (`SELECT ... FOR UPDATE`).
- **Onlayn to'lov:** Click/Payme kalitlari kiritilmagan bo'lsa, bu usullar mijozga "Tez orada ulanadi" deb ko'rsatiladi va server ularni qabul qilmaydi. Buyurtma **faqat** to'lov tizimining imzolangan callback'i kelgandan keyin "To'langan" bo'ladi — soxta muvaffaqiyatli to'lov yo'q.

---

## Loyiha tuzilishi

```
database/
  schema.sql          jadvallar
  seed.sql            demo menyu, admin, sozlamalar, promo-kodlar
  demo_orders.sql     dashboard uchun ~60 kunlik demo buyurtmalar (ixtiyoriy)
backend/
  api/
    index.php         barcha endpoint'lar ro'yxati (router)
    config.example.php → config.php ga nusxa oling
    src/Core/         DB, router, auth, validator, rate-limit, sozlamalar
    src/Services/     PricingService (narx hisoblash), OrderService
    src/Payments/     ClickProvider, PaymeProvider
    src/Controllers/  mijoz va admin controllerlari
    uploads/          yuklangan rasmlar
    bin/generate-demo-orders.php
  dev-router.php      lokal ishga tushirish uchun
  tests/smoke.sh      API smoke test
frontend/
  src/pages/          mijoz sahifalari
  src/admin/          admin panel (alohida yuklanadigan bundle)
  src/pwa/            o'rnatish, yangilash, oflayn
  public/.htaccess    SPA va kesh qoidalari
build-deploy.sh       hostingga yuklash uchun tayyor papka yaratadi
```

---

## Shared hostingga o'rnatish (cPanel va boshqalar)

**Talablar:** PHP 8.2+ (`pdo_mysql`, `mbstring`, `fileinfo`, `gd` tavsiya etiladi), MySQL, Apache `mod_rewrite`, HTTPS (PWA va geolokatsiya uchun majburiy).

1. **Build** (o'z kompyuteringizda, Node.js 18+ bilan):
   ```bash
   ./build-deploy.sh
   ```
   Natija: `deploy/public_html/` (sayt + `api/`) va `deploy/*.sql`.

2. **Baza:** cPanel → MySQL Databases'da baza va foydalanuvchi yarating. phpMyAdmin orqali tartib bilan import qiling:
   `schema.sql` → `seed.sql` → (ixtiyoriy) `demo_orders.sql`.
   Real ishga tushirishdan oldin demo buyurtmalarni import qilmang.

3. **Fayllar:** `deploy/public_html/` ichidagi hamma narsani (yashirin `.htaccess` fayllar bilan) hostingdagi `public_html/` ga yuklang.

4. **Konfiguratsiya:** `public_html/api/config.example.php` dan `config.php` nusxasini yarating va to'ldiring:
   - `db` — baza ma'lumotlari;
   - `app_url` — saytingiz manzili, masalan `https://fastfood.uz` (to'lovdan qaytish uchun);
   - `env` → `production`.

5. **Huquqlar:** `api/uploads/` papkasiga yozish huquqi bering (odatda 755).

6. **Admin:** `https://saytingiz/admin` → `admin@appetit.uz` / `Admin12345`.
   **Darhol** Sozlamalar → "Mening parolim" orqali parolni o'zgartiring.

7. Sozlamalarda restoran koordinatalari, telefon, ish vaqti va yetkazish narxlarini kiriting.

> `mod_rewrite` o'chirilgan hostinglarda API `api/index.php?route=/products` ko'rinishida ham ishlaydi.
> Frontend boshqa domenda bo'lsa: frontend'ni `VITE_API_URL=https://api.domen.uz/api npm run build` bilan yig'ing va `config.php` dagi `cors_origins` ga frontend domenini qo'shing.

---

## Vercel'ga deploy (PostgreSQL bilan)

Loyiha Vercel'da ham ishlaydi: frontend statik, PHP API esa `vercel-php` runtime orqali serverless funksiya sifatida (`vercel.json`, `api/index.php`). Vercel MySQL bermagani uchun baza sifatida **Neon** yoki **Supabase** (PostgreSQL) ishlatiladi — backend ikkala bazani ham qo'llaydi.

1. Vercel → loyiha → **Storage** → **Create Database** → **Neon** → loyihaga ulang. Vercel `DATABASE_URL` / `DATABASE_URL_UNPOOLED` o'zgaruvchilarini avtomatik qo'shadi.
2. **Redeploy** qiling. Birinchi so'rovda jadvallar, menyu va (agar `DEMO_DATA=1` bo'lsa) demo buyurtmalar avtomatik yaratiladi.
3. Admin: `/admin` → `admin@appetit.uz` / `Admin12345` — parolni darhol o'zgartiring.

Muhit o'zgaruvchilari (Settings → Environment Variables):

| O'zgaruvchi | Vazifasi |
|---|---|
| `DATABASE_URL_UNPOOLED` yoki `DATABASE_URL` | Neon/Supabase tomonidan avtomatik qo'shiladi |
| `DEMO_DATA` | `1` — bo'sh bazaga 60 kunlik demo buyurtmalar qo'shish |
| `APP_URL` | Sayt manzili (bo'lmasa Vercel production domeni olinadi) |
| `CLICK_SERVICE_ID`, `CLICK_MERCHANT_ID`, `CLICK_MERCHANT_USER_ID`, `CLICK_SECRET_KEY` | Click ulash |
| `PAYME_MERCHANT_ID`, `PAYME_KEY`, `PAYME_TEST_MODE` | Payme ulash |
| `AUTO_INSTALL` | `0` — avtomatik o'rnatishni o'chirish |
| `CATALOG_VERSION` | Qiymati o'zgartirilsa, **faqat menyu** (kategoriya, mahsulot, variant, aksiya) `database/seed.sql` dagi bilan almashtiriladi. Mijozlar, buyurtmalar, adminlar va promo-kodlar saqlanadi. |
| `SEED_VERSION` | Qiymati o'zgartirilsa, baza **bir marta** demo holatga qaytariladi (barcha buyurtma va mijozlar o'chadi!). Faqat ataylab ishlating. |

Vercel'da fayl tizimi doimiy emas, shuning uchun admin yuklagan rasmlar bazada saqlanadi va `/api/media/...` orqali beriladi.

## Click va Payme ulash

Shartnoma imzolangach, kabinetdan olingan ma'lumotlarni `api/config.php` ga kiriting va `enabled => true` qiling.

**Click** (merchant kabinetida):
- Prepare URL: `https://saytingiz/api/payments/click/prepare`
- Complete URL: `https://saytingiz/api/payments/click/complete`
- `service_id`, `merchant_id`, `merchant_user_id`, `secret_key`

**Payme** (business kabinetida):
- Endpoint: `https://saytingiz/api/payments/payme`
- Hisob (account) maydoni: `order_id`
- `merchant_id`, `key` (test uchun `test_mode => true` va test kaliti)

Barcha metodlar (CheckPerformTransaction, CreateTransaction, PerformTransaction, CancelTransaction, CheckTransaction, GetStatement) va Click imzo tekshiruvi amalga oshirilgan. Ikkalasi ham lokal sinovdan o'tgan; ishga tushirishdan oldin to'lov tizimining test muhitida (Payme sandbox, Click test) tekshirib chiqing.

---

## Lokal ishga tushirish (dasturchilar uchun)

```bash
mysql -u root -e "CREATE DATABASE fastfood CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
```
```bash
mysql -u root fastfood < database/schema.sql && mysql -u root fastfood < database/seed.sql && mysql -u root fastfood < database/demo_orders.sql
```
```bash
cp backend/api/config.example.php backend/api/config.php   # db ma'lumotlarini kiriting, env => development
```
```bash
cd backend && php -S 127.0.0.1:8000 dev-router.php
```
```bash
cd frontend && npm install && npm run dev    # http://localhost:5173  (/api avtomatik 8000-portga proksi qilinadi)
```

Demo hisoblar:
- Admin: `admin@appetit.uz` / `Admin12345`
- Mijoz: `+998 90 123 45 67` / `Demo12345` (12 500 bonus bilan)
- Promo-kodlar: `SALOM20` (20%, 50 000 so'mdan, har mijozga 1 marta), `BEPUL` (bepul yetkazish), `KOMBO10` (10 000 so'm)

Testlar:
```bash
backend/tests/smoke.sh http://127.0.0.1:8000/api
```
```bash
cd frontend && npm run typecheck
```

Demo buyurtmalarni qayta yaratish: `php backend/api/bin/generate-demo-orders.php > database/demo_orders.sql`

---

## Brend

Logo `frontend/src/components/Brand.tsx` da matn sifatida chiziladi (Fredoka shrifti, `#DB2B1C` qizil, `#151515` qora) — har qanday o'lchamda tiniq. PWA ikonkalari, favicon va OG-rasm: `frontend/public/icons/`. Ranglar: `frontend/tailwind.config.js` (`brand`, `ink`).

## Real mahsulotlarni qo'shish

Admin panel → Mahsulotlar → "Yangi mahsulot": rasm yuklang (JPG/PNG/WEBP, 5 MB gacha, avtomatik 1600px gacha kichraytiriladi), narx, tarkib va variantlarni kiriting. Demo mahsulotlarning fotosuratlari loyiha ichida saqlangan (`frontend/public/img/menu/`, 800×600, [Unsplash License](https://unsplash.com/license) — tijoriy foydalanish bepul). Ular tashqi saytga bog'liq emas va oflayn rejimda ham keshlanadi. O'z restoraningiz fotolari bilan almashtirishingiz tavsiya etiladi. Rasm ochilmasa, kategoriya belgisi bilan zaxira ko'rinish chiqadi.

## API qisqacha

| Metod | Yo'l | Tavsif |
|---|---|---|
| GET | `/api/config` | restoran, yetkazish, ish vaqti, ochiq/yopiq, to'lov usullari |
| GET | `/api/home`, `/api/categories`, `/api/products`, `/api/products/{slug}` | katalog |
| POST | `/api/cart/quote` | server tomonida narx hisoblash |
| POST | `/api/orders` | buyurtma yaratish |
| GET | `/api/orders/{code}?token=…` yoki `?phone=…` | kuzatish |
| POST | `/api/orders/{code}/cancel`, `/pay` | bekor qilish, to'lov havolasi |
| POST | `/api/auth/register`, `/login`, `/logout`; GET `/api/auth/me` | mijoz auth |
| * | `/api/account/*` | profil, buyurtmalar, manzillar, sevimlilar, bonuslar |
| * | `/api/admin/*` | admin (Bearer token, rolga qarab) |
| POST | `/api/payments/click/prepare`, `/complete`, `/api/payments/payme` | to'lov callback'lari |
