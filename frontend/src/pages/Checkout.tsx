import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { usePickupBranch } from '../components/Branches';
import Icon, { type IconName } from '../components/Icon';
import { Sheet, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { cn, isValidPhone, maskPhone, money } from '../lib/format';
import { t } from '../lib/i18n';
import { telegramInitData, telegramName } from '../lib/telegram';
import type { Address, Order, PaymentMethod } from '../lib/types';
import { quoteBody, useQuote } from '../lib/useQuote';
import { useFetch } from '../lib/useFetch';
import { toast, useAddress, useAuth, useCart, useConfig, useMyOrders } from '../store';

const PAYMENTS: { v: PaymentMethod; label: string; text: string; icon: IconName }[] = [
  { v: 'cash', label: 'Naqd pul', text: 'Kuryerga yoki kassada', icon: 'cash' },
  { v: 'card_courier', label: 'Karta orqali', text: 'Kuryer terminali (Uzcard/Humo)', icon: 'card' },
  { v: 'click', label: 'Click', text: "Onlayn to'lov", icon: 'card' },
  { v: 'payme', label: 'Payme', text: "Onlayn to'lov", icon: 'card' },
];

/** Flat, Uzbek-labelled parts so the courier reads them the same in any UI language */
const PARTS = [
  { k: 'flat', label: 'Xonadon' },
  { k: 'entrance', label: 'Podyezd' },
  { k: 'floor', label: 'Qavat' },
  { k: 'intercom', label: 'Domofon' },
] as const;
type PartKey = (typeof PARTS)[number]['k'];
type Parts = Record<PartKey, string>;

function parseDetails(s: string | undefined): Parts {
  const out: Parts = { flat: '', entrance: '', floor: '', intercom: '' };
  if (!s) return out;
  let matched = false;
  for (const p of PARTS) {
    const m = s.match(new RegExp(`${p.label}:\\s*([^,]+)`));
    if (m) {
      out[p.k] = m[1].trim();
      matched = true;
    }
  }
  if (!matched) out.flat = s; // old free-text details
  return out;
}
const joinDetails = (p: Parts) =>
  PARTS.filter((x) => p[x.k].trim())
    .map((x) => `${x.label}: ${p[x.k].trim()}`)
    .join(', ');

const GEO_ASKED = 'ff_geo_asked';

/** One tappable row of the checkout list */
function Row({ icon, label, value, placeholder, onClick, error, chevron = true, children }: {
  icon: IconName;
  label?: string;
  value?: ReactNode;
  placeholder?: string;
  onClick?: () => void;
  error?: string;
  chevron?: boolean;
  children?: ReactNode;
}) {
  const body = (
    <>
      <Icon name={icon} size={22} className={cn('shrink-0', error ? 'text-brand-600' : 'text-ink-4')} />
      <span className="min-w-0 flex-1">
        {label && value && <span className="block text-xs text-ink-3">{label}</span>}
        {children ?? (value ? <span className="block truncate font-medium">{value}</span> : <span className="block text-ink-3">{placeholder ?? label}</span>)}
        {error && <span className="mt-0.5 block text-xs text-brand-700">{t(error)}</span>}
      </span>
      {onClick && chevron && <Icon name="right" size={20} className="shrink-0 text-ink-4" />}
    </>
  );
  const cls = 'flex w-full items-center gap-4 border-b border-line/10 py-4 text-left';
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(cls, 'transition active:opacity-70')}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function LocationPrompt({ open, onLater, onAllow }: { open: boolean; onLater: () => void; onAllow: () => void }) {
  return (
    <Sheet open={open} onClose={onLater}>
      <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
        <h2 className="text-[26px] font-bold leading-tight tracking-tight">{t('Joylashuvni yoqing')}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{t('Joylashuv yoqilsa, yetkazib berish manzilingizni tezroq topamiz. Bu buyurtma berishni osonlashtiradi.')}</p>
        <div className="relative mt-5 h-40 overflow-hidden rounded-3xl bg-surface" aria-hidden="true">
          <svg viewBox="0 0 400 160" className="absolute inset-0 h-full w-full text-ink/10" preserveAspectRatio="xMidYMid slice">
            <g stroke="currentColor" strokeWidth="10" fill="none" strokeLinecap="round">
              <path d="M-10 120 L160 60 L420 100" />
              <path d="M90 -10 L150 170" />
              <path d="M260 -10 L300 170" />
            </g>
            <g fill="currentColor" opacity=".6">
              <rect x="20" y="10" width="50" height="30" rx="6" />
              <rect x="185" y="95" width="60" height="40" rx="6" />
              <rect x="320" y="20" width="60" height="45" rx="6" />
            </g>
          </svg>
          <span className="absolute left-[30%] top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-night text-white shadow-lift"><Icon name="locate" size={24} /></span>
          <span className="absolute right-[16%] top-[38%] grid h-14 w-14 -translate-y-1/2 place-items-center rounded-full bg-brand-600 text-white shadow-lift"><Icon name="store" size={24} /></span>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button type="button" className="btn-soft py-4 text-base" onClick={onLater}>{t('Keyinroq')}</button>
          <button type="button" className="btn-primary py-4 text-base" onClick={onAllow}>{t('Yoqish')}</button>
        </div>
      </div>
    </Sheet>
  );
}

export default function Checkout() {
  const navigate = useNavigate();
  const { lines, orderType, setOrderType, promoCode, useBonus, clear, openBranches } = useCart();
  const branch = usePickupBranch();
  const { current: address, openPicker, set: setAddress } = useAddress();
  const { user, token } = useAuth();
  const config = useConfig((s) => s.config);
  const addOrder = useMyOrders((s) => s.add);
  const saved = useFetch<Address[]>(user ? '/account/addresses' : null);

  const [name, setName] = useState(user?.name ?? telegramName());
  const [phone, setPhone] = useState(user ? maskPhone(user.phone) : '+998');
  const [parts, setParts] = useState<Parts>(() => parseDetails(address?.details));
  const [comment, setComment] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [modeSheet, setModeSheet] = useState(false);
  const [geoPrompt, setGeoPrompt] = useState(false);

  const { quote, error: quoteError, loading } = useQuote({ lines, orderType, lat: address?.lat, lng: address?.lng, promoCode, useBonus }, token);

  useEffect(() => setParts(parseDetails(address?.details)), [address?.details]);

  if (!lines.length && !submitting) return <Navigate to="/cart" replace />;

  const closed = config && !config.is_open;
  const delivery = orderType === 'delivery';

  // choose the address: offer the device location once, then the map
  const chooseAddress = () => {
    let asked = false;
    try {
      asked = !!localStorage.getItem(GEO_ASKED);
    } catch {
      /* private mode */
    }
    if (!address && !asked && 'geolocation' in navigator) setGeoPrompt(true);
    else openPicker();
  };
  const rememberAsked = () => {
    try {
      localStorage.setItem(GEO_ASKED, '1');
    } catch {
      /* ignore */
    }
  };
  const allowLocation = () => {
    rememberAsked();
    setGeoPrompt(false);
    navigator.geolocation.getCurrentPosition(
      (pos) => openPicker({ lat: +pos.coords.latitude.toFixed(7), lng: +pos.coords.longitude.toFixed(7) }),
      () => openPicker(),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.customer_name = 'Ismingizni kiriting';
    if (!isValidPhone(phone)) errs.customer_phone = "Telefon raqamni to'liq kiriting";
    if (delivery && !address) errs.address = 'Manzilni tanlang';
    setErrors(errs);
    if (Object.keys(errs).length || !quote) return;

    const details = joinDetails(parts);
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await api.post<{ order: Order; payment_url?: string }>('/orders', {
        ...quoteBody({ lines, orderType, lat: address?.lat, lng: address?.lng, promoCode, useBonus }),
        customer_name: name.trim(),
        customer_phone: phone,
        address: delivery ? address?.address : undefined,
        address_details: delivery ? details || undefined : undefined,
        comment: comment.trim() || undefined,
        payment_method: payment,
        expected_total: quote.total,
        tg_init_data: telegramInitData(),
      });
      const o = res.order;
      addOrder({ code: o.code, token: o.access_token!, created_at: o.created_at, total: o.total });
      if (delivery && address) setAddress({ ...address, details });
      clear();
      useAuth.getState().refresh();
      if (res.payment_url) {
        window.location.href = res.payment_url;
        return;
      }
      navigate(`/order/${o.code}?token=${o.access_token}&new=1`, { replace: true });
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError) {
        setErrors(err.errors);
        setFormError(err.message);
        if (err.code === 'price_changed') toast('Narxlar yangilandi — yangi summani tekshiring', 'error');
      } else {
        setFormError("Buyurtma yuborilmadi. Qayta urinib ko'ring.");
      }
    }
  };

  const canSubmit = !submitting && !!quote && !quoteError && quote.can_order && !closed;
  const time = delivery ? config?.delivery.time_max : config?.delivery.time_min;
  const modes = [
    { v: 'delivery' as const, label: t('Yetkazib berish'), icon: 'truck' as const, enabled: config?.delivery.enabled ?? true },
    { v: 'pickup' as const, label: t('Olib ketish'), icon: 'bag' as const, enabled: config?.delivery.pickup_enabled ?? true },
  ];
  const sumRow = (label: string, value: string, green = false) => (
    <div className="flex justify-between gap-4 py-1.5 text-[15px]">
      <span className="text-ink-3">{label}</span>
      <span className={cn('font-medium tabular-nums', green && 'text-emerald-600')}>{value}</span>
    </div>
  );

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl px-4 pb-[calc(7.5rem+env(safe-area-inset-bottom))] sm:px-6" noValidate>
      {/* top bar */}
      <div className="relative flex h-16 items-center justify-center">
        <button type="button" onClick={() => navigate('/cart')} className="btn-icon absolute left-0 h-11 w-11 bg-card shadow-card" aria-label={t('Savatchaga qaytish')}>
          <Icon name="left" size={22} />
        </button>
        <span className="font-semibold">{t('Rasmiylashtirish')}</span>
      </div>

      {/* delivery / pickup */}
      <button type="button" onClick={() => setModeSheet(true)} className="mt-2 flex items-center gap-2 text-[32px] font-bold leading-tight tracking-tight">
        {delivery ? t('Yetkazib berish') : t('Olib ketish')}
        <Icon name="right" size={26} className="text-ink-4" />
      </button>

      {closed && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-night p-4 text-sm text-white">
          <Icon name="clock" size={20} className="text-flame-400" /> {t('Restoran hozir yopiq — buyurtmani ish vaqtida yuborishingiz mumkin.')}
        </div>
      )}

      <div className="mt-2">
        <Row icon="clock" label={t('Qachon?')} value=" ">
          <span className="block font-medium">
            {t('Iloji boricha tez')}
            {time ? (
              <>
                {' '}• <span className="text-emerald-600">{t('{n} daqiqagacha', { n: time })}</span>
              </>
            ) : null}
          </span>
        </Row>

        {delivery ? (
          <>
            <Row icon="pin" label={t('Yetkazib berish manzili')} value={address?.address} placeholder={t('Manzilni tanlang')} onClick={chooseAddress} error={errors.address} />
            {saved.data && saved.data.length > 0 && (
              <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto border-b border-line/10 px-4 py-3">
                {saved.data.map((a) => (
                  <button
                    type="button"
                    key={a.id}
                    onClick={() => setAddress({ address: a.address, lat: a.lat, lng: a.lng, details: a.details ?? '' })}
                    className={cn('chip shrink-0 ring-1', address?.address === a.address ? 'bg-ink text-paper ring-ink' : 'bg-card ring-line/10')}
                  >
                    <Icon name="pin" size={14} /> {t(a.label)}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-4 gap-3 py-2">
              {PARTS.map((p) => (
                <label key={p.k} className="relative block min-w-0 border-b border-line/15 pt-4 focus-within:border-brand-600">
                  <span className={cn('pointer-events-none absolute left-0 top-0 text-[11px] text-ink-3 transition-opacity', parts[p.k] ? 'opacity-100' : 'opacity-0')}>{t(p.label)}</span>
                  <input
                    value={parts[p.k]}
                    onChange={(e) => setParts({ ...parts, [p.k]: e.target.value })}
                    placeholder={t(p.label)}
                    aria-label={t(p.label)}
                    maxLength={p.k === 'flat' ? 60 : 20}
                    inputMode={p.k === 'flat' ? 'text' : 'numeric'}
                    className="w-full min-w-0 border-0 bg-transparent px-0 pb-2.5 pt-0.5 text-ink placeholder:text-ink-4 focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                  />
                </label>
              ))}
            </div>
          </>
        ) : (
          <Row icon="store" label={t('Olib ketish manzili')} value={branch ? `${branch.name} — ${branch.address}` : undefined} placeholder={t('Filialni tanlang')} onClick={() => openBranches(true)} />
        )}

        <Row icon="chat">
          <input
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={500}
            placeholder={t('Buyurtmaga izoh')}
            aria-label={t('Buyurtmaga izoh')}
            className="w-full border-0 bg-transparent p-0 text-ink placeholder:text-ink-3 focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </Row>

        <Row icon="user" error={errors.customer_name}>
          <span className="block text-xs text-ink-3">{t('Qabul qiluvchi ismi')}</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            maxLength={100}
            aria-label={t('Qabul qiluvchi ismi')}
            className="w-full border-0 bg-transparent p-0 font-medium text-ink focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </Row>
        <Row icon="phone" error={errors.customer_phone}>
          <span className="block text-xs text-ink-3">{t('Qabul qiluvchi telefoni')}</span>
          <input
            value={phone}
            onChange={(e) => setPhone(maskPhone(e.target.value))}
            inputMode="tel"
            autoComplete="tel"
            aria-label={t('Qabul qiluvchi telefoni')}
            className="w-full border-0 bg-transparent p-0 font-medium text-ink focus:outline-none focus:ring-0 focus-visible:ring-0 focus-visible:ring-offset-0"
          />
        </Row>
      </div>

      {/* payment */}
      <h2 className="mt-8 text-[26px] font-bold tracking-tight">{t("To'lov turi")}</h2>
      <div className="mt-2" role="radiogroup" aria-label={t("To'lov turi")}>
        {PAYMENTS.map((p) => {
          const available = config ? config.payments[p.v] : p.v === 'cash' || p.v === 'card_courier';
          const active = payment === p.v;
          return (
            <button
              type="button"
              key={p.v}
              role="radio"
              aria-checked={active}
              disabled={!available}
              onClick={() => setPayment(p.v)}
              className="flex w-full items-center gap-4 border-b border-line/10 py-3.5 text-left disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', p.v === 'click' ? 'bg-sky-500 text-white' : p.v === 'payme' ? 'bg-teal-500 text-white' : 'bg-surface-2 text-ink')}>
                {p.v === 'click' ? <b className="text-xs">click</b> : p.v === 'payme' ? <b className="text-[11px]">payme</b> : <Icon name={p.icon} size={20} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{t(p.label)}</span>
                <span className="block text-xs text-ink-3">{available ? t(p.text) : t('Tez orada ulanadi')}</span>
              </span>
              <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition', active ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink/20')}>
                {active && <Icon name="check" size={14} strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
      {(payment === 'click' || payment === 'payme') && (
        <p className="mt-3 text-xs text-ink-3">{t("Tasdiqlagandan so'ng to'lov sahifasiga o'tasiz. Buyurtma to'lov tasdiqlangach \"To'langan\" bo'ladi.")}</p>
      )}

      {/* totals */}
      <h2 className="mt-8 text-[26px] font-bold tracking-tight">{t('Jami')}</h2>
      <div className={cn('mt-2 transition-opacity', loading && 'opacity-60')}>
        {quoteError ? (
          <p className="text-sm font-medium text-brand-700">{t(quoteError.message)}</p>
        ) : !quote ? (
          <div className="grid h-20 place-items-center"><Spinner className="text-ink-3" /></div>
        ) : (
          <>
            {quote.order_type === 'delivery' &&
              sumRow(`${t('Yetkazib berish')}${quote.distance_km !== null ? ` · ${quote.distance_km.toFixed(1)} km` : ''}`, quote.delivery_fee === 0 ? t('Bepul') : money(quote.delivery_fee), quote.delivery_fee === 0)}
            {sumRow(t('Taomlar'), money(quote.subtotal))}
            {quote.discount > 0 && sumRow(`${t('Chegirma')} (${quote.promo?.code})`, `−${money(quote.discount)}`, true)}
            {quote.bonus_used > 0 && sumRow(t('Bonus bilan'), `−${money(quote.bonus_used)}`, true)}
            {quote.bonus_earned > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
                <Icon name="gift" size={14} className="text-brand-600" /> {t('Yetkazilgach {sum} bonus olasiz', { sum: '+' + money(quote.bonus_earned) })}
              </p>
            )}
            {quote.warnings?.map((w) => (
              <p key={w.code} className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{t(w.message)}</p>
            ))}
          </>
        )}
        {formError && <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700" role="alert">{t(formError)}</p>}
        <p className="mt-4 text-[11px] leading-relaxed text-ink-4">{t('Narxlar server tomonidan qayta tekshiriladi. Tasdiqlash orqali siz buyurtma shartlariga rozilik bildirasiz.')}</p>
      </div>

      {/* sticky confirm bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] bg-card shadow-[0_-8px_30px_rgba(0,0,0,0.08)] ring-1 ring-line/5">
        <div className="mx-auto flex max-w-2xl items-center gap-4 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
          <div className="min-w-0">
            <div className="text-sm text-ink-3">{t('Jami')}</div>
            <div className="truncate text-[26px] font-bold leading-tight tabular-nums">{quote ? money(quote.total) : '—'}</div>
          </div>
          <button type="submit" className="btn-primary ml-auto min-w-[46%] py-4 text-base" disabled={!canSubmit}>
            {submitting && <Spinner />}
            {submitting ? t('Yuborilmoqda...') : t('Tasdiqlash')}
          </button>
        </div>
      </div>

      <Sheet open={modeSheet} onClose={() => setModeSheet(false)} title={t('Buyurtma turi')}>
        <div className="space-y-2.5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {modes.map((m) => (
            <button
              type="button"
              key={m.v}
              disabled={!m.enabled}
              onClick={() => {
                setOrderType(m.v);
                setModeSheet(false);
              }}
              className={cn('flex w-full items-center gap-3.5 rounded-2xl p-4 text-left ring-1 transition disabled:opacity-40', orderType === m.v ? 'bg-brand-50 ring-2 ring-brand-600' : 'bg-card ring-line/10')}
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface"><Icon name={m.icon} size={20} /></span>
              <span className="flex-1 font-semibold">{m.label}</span>
              {orderType === m.v && <Icon name="check" size={18} className="text-brand-600" />}
            </button>
          ))}
        </div>
      </Sheet>

      <LocationPrompt
        open={geoPrompt}
        onLater={() => {
          rememberAsked();
          setGeoPrompt(false);
          openPicker();
        }}
        onAllow={allowLocation}
      />
    </form>
  );
}
