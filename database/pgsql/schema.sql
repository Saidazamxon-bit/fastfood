-- FastFood platform — PostgreSQL 13+ schema (Vercel + Neon / Supabase)
DROP TABLE IF EXISTS media, payments, bonus_transactions, order_status_history, order_items, orders,
  favorites, addresses, auth_tokens, login_attempts, product_options, products, categories,
  promo_codes, banners, settings, users, admins CASCADE;

CREATE OR REPLACE FUNCTION ff_touch_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = CURRENT_TIMESTAMP(0); RETURN NEW; END; $$ LANGUAGE plpgsql;

CREATE TABLE admins (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'manager' CHECK (role IN ('owner','manager','operator')),
  is_active SMALLINT NOT NULL DEFAULT 1,
  last_login_at TIMESTAMP(0) NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE,
  email VARCHAR(150) NULL,
  password_hash VARCHAR(255) NOT NULL,
  bonus_balance INTEGER NOT NULL DEFAULT 0 CHECK (bonus_balance >= 0),
  is_blocked SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  updated_at TIMESTAMP(0) NULL
);
CREATE TRIGGER users_touch BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION ff_touch_updated_at();

CREATE TABLE auth_tokens (
  id SERIAL PRIMARY KEY,
  token_hash CHAR(64) NOT NULL UNIQUE,
  subject_type VARCHAR(10) NOT NULL CHECK (subject_type IN ('user','admin')),
  subject_id INTEGER NOT NULL,
  user_agent VARCHAR(255) NULL,
  expires_at TIMESTAMP(0) NOT NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);
CREATE INDEX auth_tokens_subject ON auth_tokens (subject_type, subject_id);

CREATE TABLE login_attempts (
  id SERIAL PRIMARY KEY,
  scope VARCHAR(20) NOT NULL,
  identifier VARCHAR(150) NOT NULL,
  ip VARCHAR(45) NOT NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);
CREATE INDEX login_attempts_lookup ON login_attempts (scope, identifier, created_at);
CREATE INDEX login_attempts_ip ON login_attempts (scope, ip, created_at);

CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  icon VARCHAR(20) NULL,
  image VARCHAR(255) NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);

CREATE TABLE products (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name VARCHAR(150) NOT NULL,
  slug VARCHAR(160) NOT NULL UNIQUE,
  short_description VARCHAR(255) NULL,
  description TEXT NULL,
  ingredients TEXT NULL,
  price INTEGER NOT NULL CHECK (price >= 0),
  old_price INTEGER NULL,
  image VARCHAR(255) NULL,
  weight VARCHAR(50) NULL,
  calories INTEGER NULL,
  rating NUMERIC(2,1) NOT NULL DEFAULT 4.8,
  rating_count INTEGER NOT NULL DEFAULT 0,
  sold_count INTEGER NOT NULL DEFAULT 0,
  is_popular SMALLINT NOT NULL DEFAULT 0,
  is_new SMALLINT NOT NULL DEFAULT 0,
  is_available SMALLINT NOT NULL DEFAULT 1,
  is_active SMALLINT NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  updated_at TIMESTAMP(0) NULL
);
CREATE INDEX products_cat ON products (category_id, is_active);
CREATE TRIGGER products_touch BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION ff_touch_updated_at();

CREATE TABLE product_options (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  type VARCHAR(10) NOT NULL CHECK (type IN ('size','extra','sauce')),
  name VARCHAR(100) NOT NULL,
  price INTEGER NOT NULL DEFAULT 0,
  is_default SMALLINT NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX product_options_prod ON product_options (product_id, type);

CREATE TABLE banners (
  id SERIAL PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  subtitle VARCHAR(255) NULL,
  badge VARCHAR(50) NULL,
  image VARCHAR(255) NULL,
  link VARCHAR(255) NULL,
  bg_color VARCHAR(20) NOT NULL DEFAULT '#111111',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active SMALLINT NOT NULL DEFAULT 1,
  starts_at TIMESTAMP(0) NULL,
  ends_at TIMESTAMP(0) NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);

CREATE TABLE promo_codes (
  id SERIAL PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  description VARCHAR(255) NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('percent','fixed','free_delivery')),
  value INTEGER NOT NULL DEFAULT 0,
  min_order INTEGER NOT NULL DEFAULT 0,
  max_discount INTEGER NULL,
  usage_limit INTEGER NULL,
  per_user_limit INTEGER NULL,
  used_count INTEGER NOT NULL DEFAULT 0,
  starts_at TIMESTAMP(0) NULL,
  ends_at TIMESTAMP(0) NULL,
  is_active SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);

CREATE TABLE addresses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label VARCHAR(50) NOT NULL DEFAULT 'Uy',
  address VARCHAR(255) NOT NULL,
  details VARCHAR(255) NULL,
  entrance VARCHAR(20) NULL,
  floor VARCHAR(20) NULL,
  apartment VARCHAR(20) NULL,
  lat NUMERIC(10,7) NULL,
  lng NUMERIC(10,7) NULL,
  is_default SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);

CREATE TABLE favorites (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE orders (
  id SERIAL PRIMARY KEY,
  code VARCHAR(12) NOT NULL UNIQUE,
  access_token CHAR(32) NOT NULL,
  user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  order_type VARCHAR(10) NOT NULL CHECK (order_type IN ('delivery','pickup')),
  address VARCHAR(255) NULL,
  address_details VARCHAR(255) NULL,
  lat NUMERIC(10,7) NULL,
  lng NUMERIC(10,7) NULL,
  distance_km NUMERIC(6,2) NULL,
  comment VARCHAR(500) NULL,
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  bonus_used INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  bonus_earned INTEGER NOT NULL DEFAULT 0,
  promo_code_id INTEGER NULL,
  promo_code VARCHAR(40) NULL,
  payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('cash','card_courier','click','payme')),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','pending','paid','failed','refunded')),
  status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new','preparing','handed_to_courier','on_the_way','delivered','cancelled')),
  cancel_reason VARCHAR(255) NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  updated_at TIMESTAMP(0) NULL
);
CREATE INDEX orders_status ON orders (status, created_at);
CREATE INDEX orders_user ON orders (user_id, created_at);
CREATE INDEX orders_created ON orders (created_at);
CREATE TRIGGER orders_touch BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION ff_touch_updated_at();

CREATE TABLE order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NULL REFERENCES products(id) ON DELETE SET NULL,
  product_name VARCHAR(150) NOT NULL,
  product_image VARCHAR(255) NULL,
  options_json TEXT NULL,
  unit_price INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  line_total INTEGER NOT NULL
);
CREATE INDEX order_items_order ON order_items (order_id);

CREATE TABLE order_status_history (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status VARCHAR(30) NOT NULL,
  note VARCHAR(255) NULL,
  admin_id INTEGER NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);
CREATE INDEX order_status_history_order ON order_status_history (order_id);

CREATE TABLE bonus_transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id INTEGER NULL,
  amount INTEGER NOT NULL,
  type VARCHAR(10) NOT NULL CHECK (type IN ('earn','spend','refund','manual')),
  note VARCHAR(255) NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);
CREATE INDEX bonus_transactions_user ON bonus_transactions (user_id);

CREATE TABLE payments (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider VARCHAR(10) NOT NULL CHECK (provider IN ('click','payme')),
  provider_transaction_id VARCHAR(100) NULL,
  amount INTEGER NOT NULL,
  state INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'created' CHECK (status IN ('created','prepared','paid','cancelled','failed')),
  reason INTEGER NULL,
  create_time BIGINT NULL,
  perform_time BIGINT NULL,
  cancel_time BIGINT NULL,
  payload TEXT NULL,
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
  updated_at TIMESTAMP(0) NULL,
  UNIQUE (provider, provider_transaction_id)
);
CREATE INDEX payments_order ON payments (order_id);
CREATE TRIGGER payments_touch BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION ff_touch_updated_at();

CREATE TABLE settings (
  key VARCHAR(60) PRIMARY KEY,
  value TEXT NOT NULL
);

-- Uploaded images stored in the database (serverless hosts have no persistent disk)
CREATE TABLE media (
  id SERIAL PRIMARY KEY,
  name VARCHAR(40) NOT NULL UNIQUE,
  mime VARCHAR(40) NOT NULL,
  size INTEGER NOT NULL,
  data TEXT NOT NULL,              -- base64
  created_at TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0)
);
