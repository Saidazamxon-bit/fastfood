import type { OrderStatus, PaymentMethod } from './types';
import { currentLang } from './i18n';

const CURRENCY = { uz: "so'm", ru: 'сум', en: 'UZS' } as const;

export function money(n: number): string {
  return `${Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ')} ${CURRENCY[currentLang()]}`;
}

export function num(n: number): string {
  return Math.round(n).toLocaleString('ru-RU').replace(/,/g, ' ');
}

export function shortMoney(n: number): string {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1).replace('.0', '')} mlrd`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.0', '')} mln`;
  if (n >= 1_000) return `${Math.round(n / 1_000)} ming`;
  return String(n);
}

export function formatPhone(p: string): string {
  const d = p.replace(/\D/g, '');
  const m = d.match(/^998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p;
}

/** Progressive mask for phone input: "+998 90 123 45 67" */
export function maskPhone(input: string): string {
  let d = input.replace(/\D/g, '');
  if (!d.startsWith('998')) d = '998'.startsWith(d) ? '998' : '998' + d;
  d = d.slice(0, 12);
  const parts = [d.slice(0, 3), d.slice(3, 5), d.slice(5, 8), d.slice(8, 10), d.slice(10, 12)].filter(Boolean);
  return '+' + parts.join(' ');
}

export function isValidPhone(p: string): boolean {
  return /^998\d{9}$/.test(p.replace(/\D/g, ''));
}

const MONTHS_BY_LANG = {
  uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const MONTHS = new Proxy([] as string[], { get: (_t, k) => (MONTHS_BY_LANG[currentLang()] as unknown as Record<string | symbol, unknown>)[k] }) as string[];

export function parseDate(s: string): Date {
  return new Date(s.replace(' ', 'T'));
}

export function dateTime(s: string): string {
  const d = parseDate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function time(s: string): string {
  const d = parseDate(s);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function shortDate(s: string): string {
  const d = parseDate(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function monthLabel(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  new: 'Qabul qilindi',
  preparing: 'Tayyorlanmoqda',
  handed_to_courier: 'Kuryerga berildi',
  on_the_way: "Yo'lda",
  delivered: 'Yetkazildi',
  cancelled: 'Bekor qilindi',
};

export const STATUS_TONE: Record<OrderStatus, string> = {
  new: 'bg-brand-50 text-brand-700 ring-brand-200',
  preparing: 'bg-amber-50 text-amber-800 ring-amber-200',
  handed_to_courier: 'bg-sky-50 text-sky-800 ring-sky-200',
  on_the_way: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  delivered: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  cancelled: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  cash: 'Naqd pul',
  card_courier: 'Karta (kuryerga)',
  click: 'Click',
  payme: 'Payme',
};

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  unpaid: "To'lanmagan",
  pending: "To'lov kutilmoqda",
  paid: "To'langan",
  failed: "To'lov amalga oshmadi",
  refunded: 'Qaytarilgan',
};

export function plural(n: number, word: string): string {
  return `${n} ${word}`;
}

export function cn(...cls: (string | false | null | undefined)[]): string {
  return cls.filter(Boolean).join(' ');
}
