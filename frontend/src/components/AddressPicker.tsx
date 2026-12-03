import { useEffect, useRef, useState } from 'react';
import type { Map as LeafletMap } from 'leaflet';
import { money } from '../lib/format';
import { useAddress, useConfig, type DeliveryAddress } from '../store';
import Icon from './Icon';
import { Sheet, Spinner } from './ui';
import { t } from '../lib/i18n';
import { CITIES, cityById, usePrefs } from '../lib/prefs';
import { cn } from '../lib/format';
import { nearestBranch, useBranches } from './Branches';

const NOMINATIM = 'https://nominatim.openstreetmap.org';

function haversine(lat1: number, lng1: number, lat2: number, lng2: number) {
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function shortAddress(a: Record<string, string> | undefined, fallback: string): string {
  if (!a) return fallback;
  const street = [a.road || a.pedestrian || a.neighbourhood || a.quarter, a.house_number].filter(Boolean).join(' ');
  const area = a.suburb || a.city_district || a.residential || '';
  const city = a.city || a.town || a.village || '';
  return [city, area, street].filter(Boolean).join(', ') || fallback;
}

/** Estimates delivery fee on the client (server recalculates on checkout) */
export function useDeliveryEstimate(lat: number | null, lng: number | null) {
  const config = useConfig((s) => s.config);
  const branches = useBranches();
  if (!config || lat === null || lng === null) return null;
  // measured from the nearest branch, exactly like the server does
  const b = nearestBranch(branches, lat, lng);
  const d = b ? haversine(b.lat, b.lng, lat, lng) : haversine(config.restaurant.lat, config.restaurant.lng, lat, lng);
  const tooFar = config.delivery.max_km > 0 && d > config.delivery.max_km;
  const fee = config.delivery.base_fee + (d > config.delivery.free_radius_km ? Math.ceil(d - config.delivery.free_radius_km) * config.delivery.per_km : 0);
  return { distance: d, fee, tooFar, maxKm: config.delivery.max_km };
}

/** `pinOnly`: just pick a point + address (admin branch editor) — no delivery-zone check */
export function AddressPickerBody({ initial, onConfirm, pinOnly = false }: { initial: DeliveryAddress | null; onConfirm: (a: DeliveryAddress) => void; pinOnly?: boolean }) {
  const config = useConfig((s) => s.config);
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const branches = useBranches();
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() => {
    const city = cityById(usePrefs.getState().city);
    return { lat: initial?.lat ?? city?.lat ?? config?.restaurant.lat ?? 41.3111, lng: initial?.lng ?? city?.lng ?? config?.restaurant.lng ?? 69.2797 };
  });
  const [address, setAddress] = useState(initial?.address ?? '');
  const [details, setDetails] = useState(initial?.details ?? '');
  const [geocoding, setGeocoding] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ display_name: string; lat: string; lon: string; address?: Record<string, string> }[]>([]);
  const [mapFailed, setMapFailed] = useState(false);
  // the map is optional: the customer can always just type the address
  const [mode, setMode] = useState<'map' | 'manual'>(() => (!pinOnly && initial?.address && initial.lat == null ? 'manual' : 'map'));
  const lang = usePrefs((s) => s.lang);
  const [cityId, setCityId] = useState(() => usePrefs.getState().city);
  const [street, setStreet] = useState(() => (initial?.address && initial.lat == null ? initial.address : ''));
  const [landmark, setLandmark] = useState('');
  const [locating, setLocating] = useState(false);
  const skipGeocode = useRef(!!initial?.address);
  const rawEstimate = useDeliveryEstimate(center.lat, center.lng);
  const estimate = pinOnly ? null : rawEstimate;

  // init map (leaflet is loaded lazily to keep the main bundle small)
  useEffect(() => {
    if (mode !== 'map') return;
    let cancelled = false;
    import('leaflet')
      .then((L) => {
        if (cancelled || !mapEl.current || mapRef.current) return;
        const map = L.map(mapEl.current, { zoomControl: false, attributionControl: true }).setView([center.lat, center.lng], 16);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap',
        }).addTo(map);
        L.control.zoom({ position: 'bottomright' }).addTo(map);
        if (config && config.delivery.max_km > 0) {
          for (const b of branches) {
            L.circle([b.lat, b.lng], { radius: config.delivery.max_km * 1000, color: '#e63226', weight: 1, fillOpacity: 0.03 }).addTo(map);
          }
        }
        map.on('moveend', () => {
          const c = map.getCenter();
          setCenter({ lat: +c.lat.toFixed(7), lng: +c.lng.toFixed(7) });
        });
        mapRef.current = map;
        setTimeout(() => map.invalidateSize(), 250);
      })
      .catch(() => {
        setMapFailed(true);
        setMode('manual');
      });
    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // reverse geocode the pin position
  useEffect(() => {
    if (skipGeocode.current) {
      skipGeocode.current = false;
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setGeocoding(true);
      try {
        const r = await fetch(`${NOMINATIM}/reverse?format=jsonv2&accept-language=uz&zoom=18&lat=${center.lat}&lon=${center.lng}`, { signal: ctrl.signal });
        const j = await r.json();
        setAddress(shortAddress(j.address, j.display_name || ''));
      } catch {
        /* offline: user can type the address */
      } finally {
        if (!ctrl.signal.aborted) setGeocoding(false);
      }
    }, 700);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [center.lat, center.lng]);

  // address search
  useEffect(() => {
    if (query.trim().length < 3) {
      setResults([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const vb = `&viewbox=${center.lng - 0.4},${center.lat + 0.3},${center.lng + 0.4},${center.lat - 0.3}`;
        const r = await fetch(`${NOMINATIM}/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=uz&accept-language=uz${vb}&q=${encodeURIComponent(query)}`, { signal: ctrl.signal });
        setResults(await r.json());
      } catch {
        /* ignore */
      }
    }, 600);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [query, config]);

  const flyTo = (lat: number, lng: number) => {
    setCenter({ lat, lng });
    mapRef.current?.setView([lat, lng], 17);
  };

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        flyTo(+pos.coords.latitude.toFixed(7), +pos.coords.longitude.toFixed(7));
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const manual = mode === 'manual';
  const city = cityById(cityId);
  const manualAddress = () => {
    const parts = [city?.name.uz, street.trim()].filter(Boolean).join(', ');
    return (landmark.trim() ? `${parts} (mo'ljal: ${landmark.trim()})` : parts).slice(0, 255);
  };
  const canConfirm = manual ? street.trim().length >= 3 : address.trim().length >= 5 && !estimate?.tooFar;
  const confirm = () =>
    manual
      ? onConfirm({ address: manualAddress(), lat: null, lng: null, details: details.trim() })
      : onConfirm({ address: address.trim(), lat: mapFailed ? null : center.lat, lng: mapFailed ? null : center.lng, details: details.trim() });

  return (
    <div className="flex flex-col">
      {!pinOnly && (
        <div className="px-5 pb-3 pt-1">
          <div role="tablist" aria-label={t('Manzilni kiritish usuli')} className="relative grid grid-cols-2 rounded-full bg-surface p-1 ring-1 ring-line/5">
            <span aria-hidden="true" className={cn('absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-card shadow-sm ring-1 ring-line/5 transition-transform duration-300', manual && 'translate-x-full')} />
            {(
              [
                ['map', 'map', t('Xaritada')],
                ['manual', 'keyboard', t("Qo'lda yozish")],
              ] as const
            ).map(([m, icon, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                disabled={m === 'map' && mapFailed}
                onClick={() => setMode(m)}
                className={cn('relative z-10 flex items-center justify-center gap-2 rounded-full py-2 text-[13px] font-semibold transition disabled:opacity-40', mode === m ? 'text-ink' : 'text-ink-3')}
              >
                <Icon name={icon} size={16} /> {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {manual ? (
        <div className="space-y-3 px-5 pb-2 pt-1">
          <div>
            <span className="label">{t('Shahar')}</span>
            <div className="relative">
              <Icon name="building" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
              <select className="input appearance-none pl-11 pr-10" value={cityId} onChange={(e) => setCityId(e.target.value)} aria-label={t('Shahar')}>
                {CITIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.name[lang]}</option>
                ))}
              </select>
              <Icon name="down" size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-3" />
            </div>
          </div>
          <div>
            <span className="label">{t("Ko'cha, uy raqami")}</span>
            <div className="relative">
              <Icon name="pin" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
              <input className="input pl-11" value={street} onChange={(e) => setStreet(e.target.value)} placeholder={t("Masalan: Amir Temur ko'chasi, 15-uy")} maxLength={200} autoComplete="street-address" autoFocus />
            </div>
          </div>
          <div>
            <span className="label">{t("Mo'ljal")} <span className="text-ink-4">({t('ixtiyoriy')})</span></span>
            <div className="relative">
              <Icon name="flag" size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
              <input className="input pl-11" value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder={t('Masalan: Korzinka yonida')} maxLength={80} />
            </div>
          </div>
          <p className="flex gap-2.5 rounded-2xl bg-surface p-3 text-xs leading-relaxed text-ink-3">
            <Icon name="info" size={16} className="mt-px shrink-0" />
            {t("Xaritada nuqta belgilanmasa, yetkazib berish bazaviy narxda hisoblanadi, kuryer esa yozilgan manzil bo'yicha keladi.")}
          </p>
        </div>
      ) : (
        <div className="relative h-[42vh] min-h-[260px] bg-surface sm:h-80">
          <div ref={mapEl} className="h-full w-full" />
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full">
            <div className="flex flex-col items-center">
              <div className="grid h-11 w-11 place-items-center rounded-full bg-brand-600 text-white shadow-brand ring-4 ring-card">
                <Icon name="pin" size={22} />
              </div>
              <div className="h-3 w-0.5 bg-ink" />
            </div>
          </div>
          <div className="absolute inset-x-3 top-3 z-[600]">
            <div className="relative">
              <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Ko'cha yoki mo'ljalni qidiring")}
                className="input bg-card pl-11 shadow-card"
                aria-label={t('Manzilni qidirish')}
              />
            </div>
            {results.length > 0 && (
              <ul className="mt-2 overflow-hidden rounded-2xl bg-card shadow-lift">
                {results.map((r) => (
                  <li key={r.lat + r.lon}>
                    <button
                      className="flex w-full items-start gap-3 px-4 py-3 text-left text-sm hover:bg-surface"
                      onClick={() => {
                        skipGeocode.current = true;
                        setAddress(shortAddress(r.address, r.display_name));
                        flyTo(+(+r.lat).toFixed(7), +(+r.lon).toFixed(7));
                        setResults([]);
                        setQuery('');
                      }}
                    >
                      <Icon name="pin" size={16} className="mt-0.5 shrink-0 text-ink-4" />
                      {r.display_name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button onClick={locate} className="glass absolute bottom-3 left-3 z-[600] inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-ink transition active:scale-95">
            {locating ? <Spinner /> : <Icon name="locate" size={16} />} {t('Mening joylashuvim')}
          </button>
        </div>
      )}

      <div className="space-y-3 p-5">
        {!manual && (
          <div>
            <span className="label flex items-center gap-2">{t('Manzil')} {geocoding && <Spinner className="h-3 w-3 text-ink-4" />}</span>
            <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t("Ko'cha, uy raqami")} maxLength={255} />
          </div>
        )}
        <div className={pinOnly ? 'hidden' : undefined}>
          <span className="label">{t("Podyezd, qavat, xonadon")} <span className="text-ink-4">({t('ixtiyoriy')})</span></span>
          <input className="input" value={details} onChange={(e) => setDetails(e.target.value)} placeholder={t('Masalan: 2-podyezd, 5-qavat, 24-xonadon')} maxLength={255} />
        </div>
        {estimate && !manual && (
          <div className={`flex items-center gap-3 rounded-2xl p-3 text-sm ${estimate.tooFar ? 'bg-brand-50 text-brand-800' : 'bg-surface'}`}>
            <Icon name="truck" size={20} className="shrink-0" />
            {estimate.tooFar ? (
              <span>{t('Bu manzil yetkazib berish hududidan tashqarida ({d} km, maksimal {max} km)', { d: estimate.distance.toFixed(1), max: estimate.maxKm })}</span>
            ) : (
              <span>
                {t('Filialgacha {d} km · yetkazib berish taxminan', { d: estimate.distance.toFixed(1) })} <b>{money(estimate.fee)}</b>
                {config && config.delivery.free_from > 0 && <span className="text-ink-3"> ({t('{sum} dan bepul', { sum: money(config.delivery.free_from) })})</span>}
              </span>
            )}
          </div>
        )}
        <button className="btn-primary w-full py-3.5 text-[15px]" disabled={!canConfirm} onClick={confirm}>
          {pinOnly ? t('Shu nuqtani tanlash') : t('Manzilni tasdiqlash')}
        </button>
      </div>
    </div>
  );
}

export default function AddressPicker() {
  const { pickerOpen, closePicker, current, set, pickerCenter } = useAddress();
  const initial = pickerCenter ? { address: '', lat: pickerCenter.lat, lng: pickerCenter.lng } : current;
  return (
    <Sheet open={pickerOpen} onClose={closePicker} title={t('Yetkazib berish manzili')}>
      {pickerOpen && <AddressPickerBody initial={initial} onConfirm={set} />}
    </Sheet>
  );
}
