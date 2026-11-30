import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import Icon from '../components/Icon';
import { Sheet, Spinner } from '../components/ui';
import { t } from '../lib/i18n';
import { inTelegram } from '../lib/telegram';

/**
 * MANDATORY update: when a new version (service worker) is waiting, a full-screen
 * blocking screen is shown. It cannot be dismissed — the only action is "Yangilash".
 */
const MANDATORY_MARKER = 'ff-client-mandatory-v1';

export function UpdatePrompt() {
  const [updating, setUpdating] = useState(false);
  const [newVersionActive, setNewVersionActive] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    // tells the service worker that this device runs the build with the mandatory update screen
    window.caches?.open(MANDATORY_MARKER).catch(() => {});
    // a new version took control of this page -> the running code is outdated
    const hadController = !!navigator.serviceWorker.controller;
    const onChange = () => {
      if (hadController) setNewVersionActive(true);
    };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onChange);
  }, []);

  const {
    needRefresh: [waitingVersion],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => {
        if (navigator.onLine) reg.update().catch(() => {});
      };
      // check on start, every 10 minutes, and whenever the installed app comes back to the foreground
      check();
      setInterval(check, 10 * 60 * 1000);
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check());
      window.addEventListener('online', check);
    },
  });

  const needRefresh = newVersionActive || waitingVersion;

  // lock the page underneath: no scrolling, no keyboard escape
  useEffect(() => {
    if (!needRefresh) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const block = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    document.addEventListener('keydown', block, true);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener('keydown', block, true);
    };
  }, [needRefresh]);

  if (!needRefresh) return null;

  const update = () => {
    setUpdating(true);
    if (newVersionActive) {
      window.location.reload();
      return;
    }
    updateServiceWorker(true);
    // safety net: if the new worker does not take control, reload anyway
    setTimeout(() => window.location.reload(), 4000);
  };

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-center justify-center bg-night/95 p-6 backdrop-blur-md"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="update-title"
      aria-describedby="update-text"
    >
      <div className="w-full max-w-sm animate-fade-up text-center text-white">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-brand-600 shadow-brand">
          <Icon name="refresh" size={36} className={updating ? 'animate-spin' : ''} />
        </div>
        <h2 id="update-title" className="mt-6 text-2xl font-bold">{t('Yangi versiya chiqdi')}</h2>
        <p id="update-text" className="mt-2 text-sm leading-relaxed text-white/70">
          {t('Ilovadan foydalanishni davom ettirish uchun uni yangilang. Savatchangiz saqlanib qoladi.')}
        </p>
        <button className="btn-primary mt-8 w-full py-4 text-base" onClick={update} disabled={updating} autoFocus>
          {updating ? <Spinner /> : <Icon name="refresh" size={18} />}
          {updating ? t('Yangilanmoqda...') : t('Yangilash')}
        </button>
      </div>
    </div>
  );
}

export function OfflineBanner() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (online) return null;
  return (
    <div className="bg-amber-400 text-night">
      <div className="container-x flex items-center gap-2 py-2 text-xs font-medium">
        <Icon name="wifiOff" size={16} />
        {t("Internet aloqasi yo'q. Menyuning saqlangan nusxasi ko'rsatilmoqda — buyurtma berish uchun internetga ulaning.")}
      </div>
    </div>
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'ff_install_dismissed';

function recentlyDismissed() {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - t < 7 * 86400_000;
  } catch {
    return false;
  }
}

/** Android/desktop: native install prompt. iOS Safari: "Add to Home Screen" instructions. */
export function InstallPrompt() {
  const [evt, setEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosOpen, setIosOpen] = useState(false);
  const [showIos, setShowIos] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone;
    if (standalone || recentlyDismissed() || inTelegram()) return;
    const handler = (e: Event) => {
      e.preventDefault();
      setEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    const ua = navigator.userAgent;
    const isIos = /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios/i.test(ua);
    let t: ReturnType<typeof setTimeout> | undefined;
    if (isIos) t = setTimeout(() => setShowIos(true), 15000);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      if (t) clearTimeout(t);
    };
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
    setEvt(null);
    setShowIos(false);
  };

  if (!evt && !showIos) return null;
  return (
    <>
      <div className="fixed inset-x-3 bottom-24 z-[800] mx-auto max-w-md animate-fade-up md:bottom-6">
        <div className="flex items-center gap-3 rounded-3xl bg-card p-3 shadow-lift ring-1 ring-line/5">
          <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" className="h-12 w-12 rounded-2xl" />
          <div className="flex-1">
            <div className="text-sm font-semibold">{t("Appetit ilovasini o'rnating")}</div>
            <div className="text-xs text-ink-3">{t('Tezroq buyurtma va oflayn menyu')}</div>
          </div>
          <button className="btn-icon h-8 w-8 text-ink-3 hover:bg-surface" onClick={dismiss} aria-label={t('Yopish')}>
            <Icon name="x" size={16} />
          </button>
          <button
            className="btn-primary btn-sm"
            onClick={async () => {
              if (evt) {
                await evt.prompt();
                await evt.userChoice.catch(() => null);
                setEvt(null);
              } else setIosOpen(true);
            }}
          >
            <Icon name="download" size={14} /> {t("O'rnatish")}
          </button>
        </div>
      </div>
      <Sheet open={iosOpen} onClose={() => { setIosOpen(false); dismiss(); }} title={t("iPhone'ga o'rnatish")}>
        <ol className="space-y-4 p-5 text-sm">
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-surface font-semibold">1</span> {t('Safari pastidagi')} <Icon name="share" size={18} className="text-sky-600" /> {t('«Ulashish» tugmasini bosing')}</li>
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-surface font-semibold">2</span> {t("«Bosh ekranga qo'shish» (Add to Home Screen) ni tanlang")}</li>
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-surface font-semibold">3</span> {t("«Qo'shish» tugmasini bosing — tayyor!")}</li>
        </ol>
      </Sheet>
    </>
  );
}
