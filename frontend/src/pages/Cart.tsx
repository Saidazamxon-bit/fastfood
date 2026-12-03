import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { EmptyState, FoodImage, QtyStepper, Spinner } from '../components/ui';
import { cn, money } from '../lib/format';
import type { Quote } from '../lib/types';
import { useQuote } from '../lib/useQuote';
import { useAddress, useAuth, useCart, useConfig } from '../store';
import { t } from '../lib/i18n';
import { usePickupBranch } from '../components/Branches';

export function OrderTypeToggle() {
  const { orderType, setOrderType } = useCart();
  const config = useConfig((s) => s.config);
  const opts = [
    { v: 'delivery' as const, label: 'Yetkazib berish', icon: 'truck' as const, enabled: config?.delivery.enabled ?? true },
    { v: 'pickup' as const, label: 'Olib ketish', icon: 'bag' as const, enabled: config?.delivery.pickup_enabled ?? true },
  ];
  return (
    <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-card p-1.5 shadow-card" role="radiogroup" aria-label={t('Buyurtma turi')}>
      {opts.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={orderType === o.v}
          disabled={!o.enabled}
          onClick={() => setOrderType(o.v)}
          className={cn('flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition disabled:opacity-40', orderType === o.v ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-surface')}
        >
          <Icon name={o.icon} size={18} /> {t(o.label)}
        </button>
      ))}
    </div>
  );
}

export function Summary({ quote, loading }: { quote: Quote | null; loading: boolean }) {
  if (!quote) {
    return (
      <div className="grid h-32 place-items-center">
        <Spinner className="text-ink-3" />
      </div>
    );
  }
  const row = (label: string, value: string, cls = '') => (
    <div className={cn('flex justify-between gap-4 py-1.5 text-sm', cls)}>
      <span className="text-ink-3">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
  return (
    <div className={cn('transition-opacity', loading && 'opacity-60')}>
      {row(t('Mahsulotlar'), money(quote.subtotal))}
      {quote.discount > 0 && row(`${t('Chegirma')} (${quote.promo?.code})`, `−${money(quote.discount)}`, '[&>span:last-child]:text-emerald-600')}
      {quote.order_type === 'delivery' &&
        row(
          `${t('Yetkazib berish')}${quote.distance_km !== null ? ` · ${quote.distance_km.toFixed(1)} km` : ''}`,
          quote.delivery_fee === 0 ? t('Bepul') : money(quote.delivery_fee),
          quote.delivery_fee === 0 ? '[&>span:last-child]:text-emerald-600' : ''
        )}
      {quote.bonus_used > 0 && row(t('Bonus bilan'), `−${money(quote.bonus_used)}`, '[&>span:last-child]:text-emerald-600')}
      <div className="mt-2 flex items-end justify-between border-t border-dashed border-line/10 pt-3">
        <span className="font-semibold">{t('Jami')}</span>
        <span className="text-xl font-bold tabular-nums">{money(quote.total)}</span>
      </div>
      {quote.bonus_earned > 0 && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-3">
          <Icon name="gift" size={14} className="text-brand-600" /> {t('Yetkazilgach {sum} bonus olasiz', { sum: '+' + money(quote.bonus_earned) })}
        </p>
      )}
    </div>
  );
}

export default function Cart() {
  const navigate = useNavigate();
  const { lines, setQty, remove, clear, promoCode, setPromo, orderType, useBonus, setUseBonus, openBranches, branchId } = useCart();
  const branch = usePickupBranch();
  void branchId; // re-quote when the pickup branch changes
  const address = useAddress((s) => s.current);
  const openPicker = useAddress((s) => s.openPicker);
  const user = useAuth((s) => s.user);
  const token = useAuth((s) => s.token);
  const [promoInput, setPromoInput] = useState(promoCode);

  const { quote, error, loading } = useQuote({ lines, orderType, lat: address?.lat, lng: address?.lng, promoCode, useBonus }, token);

  useEffect(() => setPromoInput(promoCode), [promoCode]);

  if (!lines.length) {
    return (
      <EmptyState
        icon="cart"
        title={t("Savatcha bo'sh")}
        text={t('Menyudan sevimli taomlaringizni tanlang — biz tez tayyorlab, issiq holda yetkazamiz.')}
        action={<Link to="/menu" className="btn-primary">{t("Menyuga o'tish")}</Link>}
      />
    );
  }

  const canCheckout = !!quote && !error && quote.can_order && !loading;
  const goCheckout = () => {
    if (orderType === 'delivery' && !address) {
      openPicker();
      return;
    }
    navigate('/checkout');
  };

  const freeLeft = quote && orderType === 'delivery' && quote.free_delivery_from > 0 && quote.delivery_fee > 0 ? quote.free_delivery_from - (quote.subtotal - quote.discount) : 0;

  return (
    <div className="container-x pt-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">{t('Savatcha')}</h1>
        <button onClick={clear} className="text-sm font-medium text-ink-3 hover:text-brand-600">{t('Tozalash')}</button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px] [&>*]:min-w-0">
        <div className="space-y-3">
          {lines.map((l, i) => {
            const ql = quote?.items[i];
            return (
              <div key={l.key} className="flex gap-4 rounded-3xl bg-card p-3 shadow-card animate-fade-up">
                <Link to={`/product/${l.slug}`} className="shrink-0">
                  <FoodImage src={l.image} alt={l.name} width={200} className="h-24 w-24 rounded-2xl" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <Link to={`/product/${l.slug}`} className="font-semibold leading-snug hover:text-brand-600">{l.name}</Link>
                    {l.quantity > 1 && (
                      <button onClick={() => remove(l.key)} className="btn-icon -mr-1 -mt-1 h-8 w-8 text-ink-4 hover:bg-surface hover:text-brand-600" aria-label={`${l.name} — ${t("o'chirish")}`}>
                        <Icon name="x" size={16} />
                      </button>
                    )}
                  </div>
                  {(l.options_label || ql?.options.size) && (
                    <p className="mt-0.5 line-clamp-2 text-xs text-ink-3">
                      {l.options_label || [ql?.options.size?.name, ...(ql?.options.extras ?? []).map((e) => `+ ${e.name}`), ql?.options.sauce && `Sous: ${ql.options.sauce.name}`].filter(Boolean).join(', ')}
                    </p>
                  )}
                  <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                    <div className="leading-tight">
                      {l.quantity > 1 && <div className="text-xs text-ink-4">{l.quantity} × {money(ql?.unit_price ?? l.unit_price)}</div>}
                      <div className="font-semibold tabular-nums">{money(ql?.line_total ?? l.unit_price * l.quantity)}</div>
                    </div>
                    <QtyStepper value={l.quantity} min={0} size="sm" onChange={(v) => setQty(l.key, v)} />
                  </div>
                </div>
              </div>
            );
          })}

          {/* promo */}
          <div className="rounded-3xl bg-card p-4 shadow-card">
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setPromo(promoInput.trim().toUpperCase());
              }}
            >
              <div className="relative flex-1">
                <Icon name="percent" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-brand-600" />
                <input value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} placeholder={t('Promo-kod')} className="input pl-11 uppercase" maxLength={40} aria-label={t('Promo-kod')} />
              </div>
              {promoCode && promoCode === promoInput ? (
                <button type="button" className="btn-ghost" onClick={() => setPromo('')}>{t('Bekor qilish')}</button>
              ) : (
                <button type="submit" className="btn-dark" disabled={!promoInput.trim()}>{t("Qo'llash")}</button>
              )}
            </form>
            {quote?.promo && <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-700"><Icon name="check" size={14} /> {quote.promo.description || t("Promo-kod qo'llandi")}</p>}
            {quote?.promo_error && <p className="mt-2 text-xs font-medium text-brand-700">{quote.promo_error}</p>}
          </div>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-28 lg:self-start">
          <OrderTypeToggle />
          {orderType === 'delivery' && (
            <button onClick={() => openPicker()} className="flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left shadow-card transition hover:shadow-lift">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name="pin" size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs text-ink-3">{t('Yetkazib berish manzili')}</span>
                <span className="block truncate text-sm font-medium">{address?.address || t('Manzilni xaritadan tanlang')}</span>
              </span>
              <Icon name="right" size={18} className="text-ink-4" />
            </button>
          )}
          {orderType === 'pickup' && branch && (
            <button onClick={() => openBranches(true)} className="flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left shadow-card">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-ink text-paper"><Icon name="store" size={20} /></span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block text-xs text-ink-3">{t('Olib ketish manzili')}</span>
                <span className="block font-semibold">{branch.name}</span>
                <span className="block truncate text-ink-2">{branch.address}</span>
              </span>
              <span className="text-xs font-semibold text-brand-600">{t("O'zgartirish")}</span>
            </button>
          )}

          {user && (quote?.bonus_available ?? 0) > 0 && (
            <label className="flex cursor-pointer items-center gap-3 rounded-3xl bg-card p-4 shadow-card">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-amber-50 text-amber-600"><Icon name="gift" size={20} /></span>
              <span className="flex-1 text-sm">
                <span className="block font-medium">{t("Bonus bilan to'lash")}</span>
                <span className="text-xs text-ink-3">{money(quote!.bonus_available)} gacha ishlatish mumkin</span>
              </span>
              <input type="checkbox" className="peer sr-only" checked={useBonus} onChange={(e) => setUseBonus(e.target.checked)} />
              <span className="relative h-7 w-12 rounded-full bg-surface-2 transition after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-brand-600 peer-checked:after:translate-x-5" />
            </label>
          )}

          {freeLeft > 0 && (
            <div className="rounded-3xl bg-night p-4 text-white">
              <div className="flex items-center gap-2 text-sm"><Icon name="truck" size={18} className="text-flame-400" /> {t('Bepul yetkazish uchun yana')} <b>{money(freeLeft)}</b></div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
                <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${Math.min(100, ((quote!.subtotal - quote!.discount) / quote!.free_delivery_from) * 100)}%` }} />
              </div>
            </div>
          )}

          <div className="rounded-3xl bg-card p-5 shadow-card">
            {error ? (
              <div className="text-sm text-brand-700">
                <p className="font-medium">{t(error.message)}</p>
                {error.code === 'out_of_zone' && <button className="btn-soft btn-sm mt-3" onClick={() => openPicker()}>{t("Manzilni o'zgartirish")}</button>}
              </div>
            ) : (
              <Summary quote={quote} loading={loading} />
            )}
            {quote?.warnings.map((w) => (
              <p key={w.code} className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">{t(w.message)}</p>
            ))}
            <button className="btn-primary mt-4 hidden w-full py-3.5 text-base md:flex" disabled={!canCheckout} onClick={goCheckout}>
              {t('Rasmiylashtirish')} <Icon name="right" size={18} />
            </button>
          </div>
        </aside>
      </div>

      {/* phone: checkout bar pinned above the tab bar */}
      <div className="h-24 md:hidden" aria-hidden="true" />
      <div className="fixed inset-x-3 bottom-[calc(var(--tabbar)-2px)] z-[650] md:hidden">
        <div className="glass mx-auto flex max-w-md items-center gap-3 rounded-[28px] py-2.5 pl-5 pr-2.5">
          <div className="min-w-0 leading-tight">
            <div className="text-[11px] text-ink-3">{t('Jami')}{quote?.bonus_earned ? ` · +${money(quote.bonus_earned)} ${t('bonus')}` : ''}</div>
            <div className="truncate text-lg font-bold tabular-nums">{quote ? money(quote.total) : '—'}</div>
          </div>
          <button className="btn-primary ml-auto flex-1 rounded-full py-3.5 text-[15px]" disabled={!canCheckout} onClick={goCheckout}>
            {t('Rasmiylashtirish')} <Icon name="right" size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
