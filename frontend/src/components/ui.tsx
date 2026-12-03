import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { imageUrl } from '../lib/api';
import { cn } from '../lib/format';
import { useToast } from '../store';
import Icon, { type IconName } from './Icon';
import { t } from '../lib/i18n';

const CATEGORY_EMOJI: Record<string, string> = {
  cheesesteak: '🥪', burger: '🍔', 'hot-dog': '🌭', snacks: '🍟', drinks: '🥤', sauces: '🥫', combo: '🍱',
};

/** Image with graceful fallback (offline / broken link) */
export function FoodImage({ src, alt, className, width, category, eager }: { src: string | null; alt: string; className?: string; width?: number; category?: string; eager?: boolean }) {
  const url = imageUrl(src, width);
  // state is keyed by URL: a new src starts fresh, and a cached image that fires `load`
  // before any effect runs can never be reset back to "not loaded" afterwards
  const [state, setState] = useState<{ url: string | null; loaded: boolean; failed: boolean }>({ url, loaded: false, failed: false });
  const current = state.url === url ? state : { url, loaded: false, failed: false };
  const failed = current.failed;
  const loaded = current.loaded;
  const setLoaded = (v: boolean) => setState({ url, loaded: v, failed: false });
  const setFailed = (v: boolean) => setState({ url, loaded: false, failed: v });
  const imgRef = useRef<HTMLImageElement | null>(null);
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0 && !loaded) setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  if (!url || failed) {
    return (
      <div className={cn('grid place-items-center bg-gradient-to-br from-orange-50 via-amber-50 to-red-50', className)} role="img" aria-label={alt}>
        <span className="text-5xl drop-shadow-sm sm:text-6xl">{CATEGORY_EMOJI[category ?? ''] ?? '🍔'}</span>
      </div>
    );
  }
  return (
    <div className={cn('relative overflow-hidden', className)}>
      {!loaded && <div className="skeleton absolute inset-0" />}
      <img
        ref={imgRef}
        src={url}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={cn('h-full w-full object-cover transition duration-500', loaded ? 'opacity-100' : 'opacity-0')}
      />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-2xl', className)} />;
}

export function QtyStepper({ value, onChange, min = 1, max = 50, size = 'md', dark = false }: { value: number; onChange: (v: number) => void; min?: number; max?: number; size?: 'sm' | 'md'; dark?: boolean }) {
  const btn = cn(
    'grid place-items-center rounded-full transition active:scale-90 disabled:opacity-40',
    size === 'sm' ? 'h-7 w-7' : 'h-9 w-9',
    dark ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-card text-ink shadow-sm ring-1 ring-line/5 hover:bg-surface'
  );
  return (
    <div className={cn('inline-flex items-center gap-1 rounded-full p-1', dark ? 'bg-white/10' : 'bg-surface')}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={t('Kamaytirish')}>
        <Icon name={value <= 1 && min === 0 ? 'trash' : 'minus'} size={size === 'sm' ? 14 : 16} />
      </button>
      <span className={cn('min-w-[1.75rem] text-center font-semibold tabular-nums', size === 'sm' ? 'text-sm' : 'text-base')} aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={t("Ko'paytirish")}>
        <Icon name="plus" size={size === 'sm' ? 14 : 16} />
      </button>
    </div>
  );
}

export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[1000] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-night/50 backdrop-blur-[2px] animate-fade-up" onClick={onClose} />
      <div className={cn('relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-4xl bg-card shadow-lift animate-slide-up sm:rounded-4xl', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
        {title !== undefined && (
          <div className="flex items-center justify-between gap-4 border-b border-line/5 px-5 py-4">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button onClick={onClose} className="btn-icon bg-surface hover:bg-surface-2" aria-label={t('Yopish')}>
              <Icon name="x" size={18} />
            </button>
          </div>
        )}
        <div className="overflow-y-auto overscroll-contain pb-safe">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function EmptyState({ icon, title, text, action }: { icon: IconName; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-16 text-center animate-fade-up">
      <div className="mb-5 grid h-20 w-20 place-items-center rounded-full bg-card shadow-card">
        <Icon name={icon} size={34} className="text-brand-600" />
      </div>
      <h3 className="text-lg font-semibold">{title}</h3>
      {text && <p className="mt-1.5 text-sm text-ink-3">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon="wifiOff"
      title={t("Ma'lumot yuklanmadi")}
      text={t(message)}
      action={onRetry && <button className="btn-dark" onClick={onRetry}><Icon name="refresh" size={16} /> {t('Qayta urinish')}</button>}
    />
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)} aria-label={t('Yuklanmoqda')} />;
}

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--tabbar)+12px)] z-[1100] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
      {toasts.map((x) => (
        <div
          key={x.id}
          className={cn(
            'pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium shadow-lift animate-fade-up',
            x.tone === 'error' ? 'bg-brand-600 text-white' : 'bg-night text-white'
          )}
        >
          {x.tone === 'success' && <Icon name="check" size={18} className="text-emerald-400" />}
          {x.tone === 'error' && <Icon name="info" size={18} />}
          <span className="flex-1">{x.message}</span>
          {x.action && (
            <button
              className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold hover:bg-white/25"
              onClick={() => {
                x.action!.onClick();
                dismiss(x.id);
              }}
            >
              {x.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

export function Field({ label, error, children, hint }: { label: string; error?: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {error ? <span className="mt-1 block text-xs text-brand-700">{t(error)}</span> : hint ? <span className="mt-1 block text-xs text-ink-4">{hint}</span> : null}
    </label>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-3">
      <Icon name="star" size={14} filled className="text-amber-400" strokeWidth={1} />
      <span className="font-semibold text-ink">{value.toFixed(1)}</span>
      {count !== undefined && <span>({count})</span>}
    </span>
  );
}
