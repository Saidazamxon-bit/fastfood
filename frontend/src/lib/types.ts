export interface Category {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  image: string | null;
  products_count: number;
  cover?: string | null;
}

export interface ProductListItem {
  id: number;
  category_id: number;
  category_slug?: string;
  name: string;
  slug: string;
  short_description: string | null;
  price: number;
  old_price: number | null;
  image: string | null;
  weight: string | null;
  rating: number;
  rating_count: number;
  sold_count: number;
  is_popular: boolean;
  is_new: boolean;
  is_available: boolean;
  has_options?: boolean;
}

export interface ProductOption {
  id: number;
  name: string;
  price: number;
  is_default: boolean;
}

export interface Product extends ProductListItem {
  description: string | null;
  ingredients: string[];
  calories: number | null;
  category_name: string;
  options: { size: ProductOption[]; extra: ProductOption[]; sauce: ProductOption[] };
  related: ProductListItem[];
  is_favorite: boolean;
}

export interface Banner {
  id: number;
  title: string;
  subtitle: string | null;
  badge: string | null;
  image: string | null;
  link: string | null;
  bg_color: string;
}

export interface HomeData {
  banners: Banner[];
  categories: Category[];
  popular: ProductListItem[];
  bestsellers: ProductListItem[];
  deals: ProductListItem[];
  fresh: (ProductListItem & { description?: string | null })[];
  stats: { delivered_orders: number; avg_rating: number; products: number };
}

export type DayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type WorkingHours = Record<DayKey, { open: string; close: string; closed: boolean }>;

export interface Branch {
  id: number;
  name: string;
  city: string;
  address: string;
  phone: string;
  lat: number;
  lng: number;
}

export interface AppConfig {
  restaurant: { name: string; phone: string; address: string; about: string; lat: number; lng: number };
  /** delivery is measured from the nearest one; older API versions may omit it */
  branches?: Branch[];
  telegram?: { bot: string | null };
  delivery: {
    enabled: boolean;
    pickup_enabled: boolean;
    base_fee: number;
    free_radius_km: number;
    per_km: number;
    max_km: number;
    free_from: number;
    min_order: number;
    time_min: number;
    time_max: number;
  };
  bonus: { percent: number; max_spend_percent: number };
  working_hours: WorkingHours;
  is_open: boolean;
  accepting_orders: boolean;
  payments: { cash: boolean; card_courier: boolean; click: boolean; payme: boolean };
}

export interface CartLine {
  key: string;
  product_id: number;
  slug: string;
  name: string;
  image: string | null;
  quantity: number;
  /** client-side estimate; server quote is authoritative */
  unit_price: number;
  size_id: number | null;
  sauce_id: number | null;
  extra_ids: number[];
  options_label: string;
}

export interface QuoteLine {
  product_id: number;
  name: string;
  slug: string;
  image: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
  size_id: number | null;
  sauce_id: number | null;
  extra_ids: number[];
  options: {
    size?: { id: number; name: string; price: number };
    sauce?: { id: number; name: string; price: number };
    extras: { id: number; name: string; price: number }[];
  };
}

export interface Quote {
  items: QuoteLine[];
  order_type: 'delivery' | 'pickup';
  subtotal: number;
  discount: number;
  promo: { id: number; code: string; type: string; description: string | null } | null;
  promo_error: string | null;
  delivery_fee: number;
  distance_km: number | null;
  branch?: Branch;
  bonus_available: number;
  bonus_used: number;
  bonus_earned: number;
  total: number;
  min_order_amount: number;
  free_delivery_from: number;
  warnings: { code: string; message: string }[];
  can_order: boolean;
}

export type OrderStatus = 'new' | 'preparing' | 'handed_to_courier' | 'on_the_way' | 'delivered' | 'cancelled';
export type PaymentMethod = 'cash' | 'card_courier' | 'click' | 'payme';

export interface OrderItem {
  id: number;
  product_id: number | null;
  name: string;
  image: string | null;
  options: QuoteLine['options'];
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: number;
  code: string;
  status: OrderStatus;
  status_label: string;
  order_type: 'delivery' | 'pickup';
  customer_name: string;
  customer_phone: string;
  address: string | null;
  address_details: string | null;
  lat: number | null;
  lng: number | null;
  distance_km: number | null;
  branch?: { id: number; name: string; address: string } | null;
  comment: string | null;
  subtotal: number;
  discount: number;
  bonus_used: number;
  bonus_earned: number;
  delivery_fee: number;
  total: number;
  promo_code: string | null;
  payment_method: PaymentMethod;
  payment_status: 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';
  cancel_reason: string | null;
  created_at: string;
  updated_at: string | null;
  items: OrderItem[];
  history: { status: string; note: string | null; created_at: string }[];
  can_cancel: boolean;
  can_pay: boolean;
  access_token?: string;
  estimated_minutes?: number | null;
  // admin
  allowed_statuses?: OrderStatus[];
  payments?: { provider: string; provider_transaction_id: string; amount: number; status: string; created_at: string }[];
  user_id?: number | null;
}

export interface User {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  bonus_balance: number;
  created_at: string;
  orders_count: number;
  favorites: number[];
}

export interface Address {
  id: number;
  label: string;
  address: string;
  details: string | null;
  entrance: string | null;
  floor: string | null;
  apartment: string | null;
  lat: number | null;
  lng: number | null;
  is_default: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; per_page: number; total: number; counts?: Record<string, number> };
}
