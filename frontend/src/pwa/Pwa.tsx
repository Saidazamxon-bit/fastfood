import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import Icon from '../components/Icon';
import { Sheet } from '../components/ui';

/** Shows "new version available" prompt when a new service worker is waiting */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // check for updates every 30 minutes while the app is open
      if (reg) setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    },
  });
  if (!needRefresh) return null;
  return (
    <div className="fixed inset-x-3 top-3 z-[1200] mx-auto max-w-md animate-fade-up pt-safe">
      <div className="flex items-center gap-3 rounded-2xl bg-night p-3 pl-4 text-white shadow-lift">
        <Icon name="refresh" size={20} className="text-flame-400" />
        <div className="flex-1 text-sm">
          <div className="font-semibold">Yangi versiya mavjud</div>
          <div className="text-xs text-white/60">Yangilash bir necha soniya oladi</div>
        </div>
        <button className="rounded-xl px-3 py-2 text-xs text-white/60 hover:text-white" onClick={() => setNeedRefresh(false)}>
          Keyinroq
        </button>
        <button className="btn-primary btn-sm" onClick={() => updateServiceWorker(true)}>
          Yangilash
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
        Internet aloqasi yo'q. Menyuning saqlangan nusxasi ko'rsatilmoqda — buyurtma berish uchun internetga ulaning.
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
    if (standalone || recentlyDismissed()) return;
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
          <img src="/icons/icon-192.png" alt="" className="h-12 w-12 rounded-2xl" />
          <div className="flex-1">
            <div className="text-sm font-semibold">Appetit ilovasini o'rnating</div>
            <div className="text-xs text-ink-3">Tezroq buyurtma va oflayn menyu</div>
          </div>
          <button className="btn-icon h-8 w-8 text-ink-3 hover:bg-surface" onClick={dismiss} aria-label="Yopish">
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
            <Icon name="download" size={14} /> O'rnatish
          </button>
        </div>
      </div>
      <Sheet open={iosOpen} onClose={() => { setIosOpen(false); dismiss(); }} title="iPhone'ga o'rnatish">
        <ol className="space-y-4 p-5 text-sm">
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-surface font-semibold">1</span> Safari pastidagi <Icon name="share" size={18} className="text-sky-600" /> «Ulashish» tugmasini bosing</li>
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-surface font-semibold">2</span> «Bosh ekranga qo'shish» (Add to Home Screen) ni tanlang</li>
          <li className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-surface font-semibold">3</span> «Qo'shish» tugmasini bosing — tayyor!</li>
        </ol>
      </Sheet>
    </>
  );
}
