import { cn } from '../lib/format';
import { t } from '../lib/i18n';
import { useTheme, type ThemeMode } from '../lib/theme';
import Icon, { type IconName } from './Icon';

const OPTIONS: { v: ThemeMode; label: string; icon: IconName }[] = [
  { v: 'light', label: 'Kun', icon: 'sun' },
  { v: 'dark', label: 'Tun', icon: 'moon' },
  { v: 'system', label: 'Tizim', icon: 'monitor' },
];

/** Light / Dark / System segmented control. `onDark` = placed on an always-dark bar. */
export default function ThemeSwitcher({ labels = false, onDark = false, stretch = false, className }: { labels?: boolean; onDark?: boolean; stretch?: boolean; className?: string }) {
  const { mode, setMode } = useTheme();
  return (
    <div
      role="radiogroup"
      aria-label={t('Mavzu')}
      className={cn('items-center gap-0.5 rounded-full p-1', stretch ? 'flex w-full' : 'inline-flex shrink-0', onDark ? 'bg-white/10 ring-1 ring-white/10' : 'bg-surface ring-1 ring-line/5', className)}
    >
      {OPTIONS.map((o) => {
        const active = mode === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={t(o.label)}
            title={t(o.label)}
            onClick={() => setMode(o.v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full text-xs font-medium transition',
              labels ? (stretch ? 'min-w-0 flex-1 justify-center px-2 py-1.5' : 'px-3 py-1.5') : 'h-8 w-8 justify-center',
              active
                ? onDark
                  ? 'bg-white text-night'
                  : 'bg-card text-ink shadow-sm'
                : onDark
                  ? 'text-white/60 hover:text-white'
                  : 'text-ink-3 hover:text-ink'
            )}
          >
            <Icon name={o.icon} size={15} />
            {labels && <span>{t(o.label)}</span>}
          </button>
        );
      })}
    </div>
  );
}
