import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { api, configureApi } from '../lib/api';
import type { AppConfig, CartLine, User } from '../lib/types';
import { t } from '../lib/i18n';

/** localStorage that never throws (private mode, quota, disabled storage) */
const safeStorage = createJSONStorage(() => ({
  getItem: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
  removeItem: (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
}));

// ---------------- cart
export function lineKey(productId: number, sizeId: number | null, extraIds: number[], sauceId: number | null): string {
  return [productId, sizeId ?? 0, [...extraIds].sort((a, b) => a - b).join('.'), sauceId ?? 0].join('|');
}

interface CartState {
  lines: CartLine[];
  promoCode: string;
  orderType: 'delivery' | 'pickup';
  useBonus: boolean;
  lastAddedAt: number;
  add: (line: Omit<CartLine, 'key'>) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  setPromo: (code: string) => void;
  setOrderType: (t: 'delivery' | 'pickup') => void;
  setUseBonus: (v: boolean) => void;
  /** pickup branch chosen by the customer (null = nearest / first in their city) */
  branchId: number | null;
  setBranch: (id: number | null) => void;
  branchSheet: boolean;
  openBranches: (open: boolean) => void;
}

export const useCart = create<CartState>()(
  persist(
    (set) => ({
      lines: [],
      promoCode: '',
      orderType: 'delivery',
      useBonus: false,
      lastAddedAt: 0,
      add: (line) =>
        set((s) => {
          const key = lineKey(line.product_id, line.size_id, line.extra_ids, line.sauce_id);
          const existing = s.lines.find((l) => l.key === key);
          const lines = existing
            ? s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l))
            : [...s.lines, { ...line, key }];
          return { lines, lastAddedAt: Date.now() };
        }),
      setQty: (key, qty) =>
        set((s) => ({
          lines: qty <= 0 ? s.lines.filter((l) => l.key !== key) : s.lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(50, qty) } : l)),
        })),
      remove: (key) => set((s) => ({ lines: s.lines.filter((l) => l.key !== key) })),
      clear: () => set({ lines: [], promoCode: '', useBonus: false }),
      setPromo: (promoCode) => set({ promoCode }),
      setOrderType: (orderType) => set({ orderType }),
      setUseBonus: (useBonus) => set({ useBonus }),
      branchId: null,
      setBranch: (branchId) => set({ branchId, branchSheet: false }),
      branchSheet: false,
      openBranches: (branchSheet) => set({ branchSheet }),
    }),
    { name: 'ff_cart', storage: safeStorage, partialize: (s) => ({ lines: s.lines, promoCode: s.promoCode, orderType: s.orderType, useBonus: s.useBonus, branchId: s.branchId }) }
  )
);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartEstimate = (lines: CartLine[]) => lines.reduce((n, l) => n + l.unit_price * l.quantity, 0);

// ---------------- customer auth
interface AuthState {
  token: string | null;
  user: User | null;
  setSession: (token: string, user: User) => void;
  setUser: (user: User) => void;
  logout: () => void;
  refresh: () => Promise<void>;
  toggleFavorite: (productId: number) => Promise<boolean>;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      logout: () => {
        const t = get().token;
        set({ token: null, user: null });
        if (t) {
          fetch(`${import.meta.env.VITE_API_URL || '/api'}/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${t}` } }).catch(() => {});
        }
      },
      refresh: async () => {
        if (!get().token) return;
        try {
          const user = await api.get<User>('/auth/me');
          set({ user });
        } catch {
          /* 401 handled globally; offline keeps cached user */
        }
      },
      toggleFavorite: async (productId) => {
        const user = get().user;
        if (!user) return false;
        const isFav = user.favorites.includes(productId);
        set({ user: { ...user, favorites: isFav ? user.favorites.filter((id) => id !== productId) : [...user.favorites, productId] } });
        try {
          if (isFav) await api.del(`/account/favorites/${productId}`);
          else await api.post(`/account/favorites/${productId}`);
          return !isFav;
        } catch (e) {
          set({ user });
          throw e;
        }
      },
    }),
    { name: 'ff_auth', storage: safeStorage }
  )
);

// ---------------- admin auth (separate session)
export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'manager' | 'operator';
}
interface AdminAuthState {
  token: string | null;
  admin: AdminUser | null;
  setSession: (token: string, admin: AdminUser) => void;
  logout: () => void;
}
export const useAdminAuth = create<AdminAuthState>()(
  persist(
    (set) => ({
      token: null,
      admin: null,
      setSession: (token, admin) => set({ token, admin }),
      logout: () => set({ token: null, admin: null }),
    }),
    { name: 'ff_admin', storage: safeStorage }
  )
);

// ---------------- app config (cached for offline)
interface ConfigState {
  config: AppConfig | null;
  load: () => Promise<void>;
}
export const useConfig = create<ConfigState>()(
  persist(
    (set) => ({
      config: null,
      load: async () => {
        try {
          set({ config: await api.get<AppConfig>('/config') });
        } catch {
          /* keep cached */
        }
      },
    }),
    { name: 'ff_config', storage: safeStorage }
  )
);

// ---------------- delivery address
export interface DeliveryAddress {
  address: string;
  lat: number | null;
  lng: number | null;
  details?: string;
}
interface AddressState {
  current: DeliveryAddress | null;
  pickerOpen: boolean;
  set: (a: DeliveryAddress) => void;
  /** where the map starts when there is no saved address yet (e.g. the device location) */
  pickerCenter: { lat: number; lng: number } | null;
  openPicker: (center?: { lat: number; lng: number }) => void;
  closePicker: () => void;
}
export const useAddress = create<AddressState>()(
  persist(
    (set) => ({
      current: null,
      pickerOpen: false,
      set: (current) => set({ current, pickerOpen: false }),
      pickerCenter: null,
      openPicker: (center) => set({ pickerOpen: true, pickerCenter: center ?? null }),
      closePicker: () => set({ pickerOpen: false }),
    }),
    { name: 'ff_address', storage: safeStorage, partialize: (s) => ({ current: s.current }) }
  )
);

// ---------------- toasts
export interface Toast {
  id: number;
  message: string;
  tone: 'default' | 'success' | 'error';
  action?: { label: string; onClick: () => void };
}
interface ToastState {
  toasts: Toast[];
  show: (message: string, tone?: Toast['tone'], action?: Toast['action']) => void;
  dismiss: (id: number) => void;
}
let toastId = 0;
export const useToast = create<ToastState>((set, get) => ({
  toasts: [],
  show: (message, tone = 'default', action) => {
    const id = ++toastId;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, tone, action }] }));
    setTimeout(() => get().dismiss(id), action ? 5000 : 3200);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
export const toast = (m: string, tone?: Toast['tone'], action?: Toast['action']) =>
  useToast.getState().show(t(m), tone, action ? { ...action, label: t(action.label) } : action);

// wire API tokens
configureApi({
  userToken: () => useAuth.getState().token,
  adminToken: () => useAdminAuth.getState().token,
  onUserUnauthorized: () => useAuth.setState({ token: null, user: null }),
  onAdminUnauthorized: () => useAdminAuth.getState().logout(),
});

// ---------------- recently placed orders (guests track orders via token)
interface MyOrdersState {
  orders: { code: string; token: string; created_at: string; total: number }[];
  add: (o: { code: string; token: string; created_at: string; total: number }) => void;
}
export const useMyOrders = create<MyOrdersState>()(
  persist(
    (set) => ({
      orders: [],
      add: (o) => set((s) => ({ orders: [o, ...s.orders.filter((x) => x.code !== o.code)].slice(0, 20) })),
    }),
    { name: 'ff_my_orders', storage: safeStorage }
  )
);
