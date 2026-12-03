import { t } from '../lib/i18n';
import { cn } from '../lib/format';
import { usePrefs, type Lang } from '../lib/prefs';
import Flag from './Flag';

export const LANG_OPTIONS: { v: Lang; short: string; label: string }[] = [
  { v: 'uz', short: 'UZ', label: "O'zbekcha" },
  { v: 'ru', short: 'RU', label: 'Русский' },
  { v: 'en', short: 'EN', label: 'English' },
];

/** UZ / RU / EN segmented control — persists and re-renders the whole app */
export default function LangSwitcher({ onDark = false, className }: { onDark?: boolean; className?: string }) {
  const { lang, setLang } = usePrefs();
  return (
    <div role="radiogroup" aria-label={t('Til')} className={cn('inline-flex shrink-0 items-center gap-0.5 rounded-full p-1', onDark ? 'bg-white/10 ring-1 ring-white/10' : 'bg-surface ring-1 ring-line/5', className)}>
      {LANG_OPTIONS.map((o) => {
        const active = lang === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.label}
            onClick={() => setLang(o.v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-xs font-semibold transition',
              active ? (onDark ? 'bg-white text-night' : 'bg-card text-ink shadow-sm') : onDark ? 'text-white/60 hover:text-white' : 'text-ink-3 hover:text-ink'
            )}
          >
            <Flag lang={o.v} round size={18} className={cn('transition', !active && 'opacity-70 grayscale-[.3]')} />
            {o.short}
          </button>
        );
      })}
    </div>
  );
}
