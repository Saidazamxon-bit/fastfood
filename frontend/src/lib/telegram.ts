/**
 * Telegram Mini App support. Telegram opens the site with `#tgWebAppData=...` in the URL;
 * we keep that signed launch data for the session (the server verifies it) and load
 * Telegram's SDK only inside Telegram, so the normal site never depends on it.
 */
interface TgWebApp {
  initData: string;
  initDataUnsafe: { user?: { id: number; first_name?: string; last_name?: string; language_code?: string } };
  ready: () => void;
  expand: () => void;
  disableVerticalSwipes?: () => void;
  setHeaderColor?: (c: string) => void;
  setBackgroundColor?: (c: string) => void;
  HapticFeedback?: { impactOccurred: (s: 'light' | 'medium') => void };
}
declare global {
  interface Window {
    Telegram?: { WebApp?: TgWebApp };
  }
}

const KEY = 'ff_tg_init';

function readHash(): string | null {
  const h = window.location.hash.replace(/^#/, '');
  if (!h.includes('tgWebAppData')) return null;
  const v = new URLSearchParams(h).get('tgWebAppData');
  return v || null;
}

let initData: string | null = null;

export function initTelegram(): void {
  try {
    initData = readHash() ?? sessionStorage.getItem(KEY);
    if (!initData) return;
    sessionStorage.setItem(KEY, initData);
    document.documentElement.classList.add('in-telegram');
    const s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-web-app.js';
    s.async = true;
    s.onload = () => {
      const w = window.Telegram?.WebApp;
      if (!w) return;
      if (w.initData) {
        initData = w.initData;
        sessionStorage.setItem(KEY, w.initData);
      }
      w.ready();
      w.expand();
      w.disableVerticalSwipes?.();
      const dark = document.documentElement.classList.contains('dark');
      w.setHeaderColor?.(dark ? '#0f0f10' : '#ffffff');
      w.setBackgroundColor?.(dark ? '#0f0f10' : '#f4f4f4');
    };
    document.head.appendChild(s);
  } catch {
    /* storage blocked: the site still works, just without Telegram notifications */
  }
}

export const inTelegram = (): boolean => !!initData;
export const telegramInitData = (): string | undefined => initData ?? undefined;

/** Name Telegram knows, to prefill the checkout */
export function telegramName(): string {
  const u = window.Telegram?.WebApp?.initDataUnsafe?.user;
  if (u) return [u.first_name, u.last_name].filter(Boolean).join(' ');
  try {
    const raw = initData && new URLSearchParams(initData).get('user');
    const p = raw ? (JSON.parse(raw) as { first_name?: string; last_name?: string }) : null;
    return p ? [p.first_name, p.last_name].filter(Boolean).join(' ') : '';
  } catch {
    return '';
  }
}
