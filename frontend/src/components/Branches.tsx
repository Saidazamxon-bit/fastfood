import { t } from '../lib/i18n';
import { cn } from '../lib/format';
import { CITIES, usePrefs } from '../lib/prefs';
import type { AppConfig, Branch } from '../lib/types';
import { useAddress, useCart, useConfig } from '../store';
import Icon from './Icon';
import { Sheet } from './ui';

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Active branches; an API without branches falls back to the single restaurant */
export function useBranches(): Branch[] {
  return branchesOf(useConfig((s) => s.config));
}

export function branchesOf(config: AppConfig | null): Branch[] {
  if (!config) return [];
  if (config.branches?.length) return config.branches;
  const r = config.restaurant;
  return [{ id: 0, name: r.name, city: 'tashkent', address: r.address, phone: r.phone, lat: r.lat, lng: r.lng }];
}

export function nearestBranch(list: Branch[], lat: number, lng: number): Branch | null {
  let best: Branch | null = null;
  let bestD = Infinity;
  for (const b of list) {
    const d = distanceKm(b.lat, b.lng, lat, lng);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

/** Branch used for pickup: the chosen one, else one in the customer's city, else the nearest */
export function usePickupBranch(): Branch | null {
  const list = useBranches();
  const branchId = useCart((s) => s.branchId);
  const city = usePrefs((s) => s.city);
  const address = useAddress((s) => s.current);
  return resolvePickupBranch(list, branchId, city, address);
}

/** Same choice outside React (used for the quote / order request) */
export function currentPickupBranch(): Branch | null {
  return resolvePickupBranch(branchesOf(useConfig.getState().config), useCart.getState().branchId, usePrefs.getState().city, useAddress.getState().current);
}

function resolvePickupBranch(list: Branch[], branchId: number | null, city: string, address: { lat?: number | null; lng?: number | null } | null): Branch | null {
  if (!list.length) return null;
  return (
    list.find((b) => b.id === branchId) ??
    list.find((b) => b.city === city) ??
    (address?.lat != null && address?.lng != null ? nearestBranch(list, address.lat, address.lng) : null) ??
    list[0]
  );
}

const cityLabel = (id: string, lang: 'uz' | 'ru' | 'en') => CITIES.find((c) => c.id === id)?.name[lang] ?? id;

/** Bottom sheet to choose the pickup branch */
export function BranchSheet() {
  const { branchSheet, openBranches, setBranch, setOrderType } = useCart();
  const list = useBranches();
  const current = usePickupBranch();
  const lang = usePrefs((s) => s.lang);
  const address = useAddress((s) => s.current);
  const sorted = [...list].sort((a, b) =>
    address?.lat != null && address?.lng != null ? distanceKm(a.lat, a.lng, address.lat, address.lng) - distanceKm(b.lat, b.lng, address.lat, address.lng) : 0
  );
  return (
    <Sheet open={branchSheet} onClose={() => openBranches(false)} title={t('Filialni tanlang')}>
      <div className="space-y-2.5 p-5" role="radiogroup">
        {sorted.map((b) => {
          const active = current?.id === b.id;
          const d = address?.lat != null && address?.lng != null ? distanceKm(b.lat, b.lng, address.lat, address.lng) : null;
          return (
            <button
              key={b.id}
              role="radio"
              aria-checked={active}
              onClick={() => {
                setOrderType('pickup');
                setBranch(b.id);
              }}
              className={cn('flex w-full items-start gap-3.5 rounded-2xl p-4 text-left ring-1 transition', active ? 'bg-brand-50 ring-2 ring-brand-600' : 'bg-card ring-line/10 hover:bg-surface')}
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface text-brand-600"><Icon name="store" size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{b.name}</span>
                <span className="block text-sm text-ink-2">{b.address}</span>
                <span className="mt-0.5 block text-xs text-ink-3">
                  {cityLabel(b.city, lang)}
                  {d !== null && ` · ${d < 10 ? d.toFixed(1) : Math.round(d)} km`}
                  {b.phone && ` · ${b.phone}`}
                </span>
              </span>
              {active && <Icon name="check" size={18} className="mt-1 text-brand-600" />}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
