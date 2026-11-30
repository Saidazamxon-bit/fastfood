import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import Icon, { type IconName } from '../components/Icon';
import { EmptyState, ErrorState, FoodImage, Skeleton, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { cn, dateTime, money, PAYMENT_LABEL, PAYMENT_STATUS_LABEL, time } from '../lib/format';
import type { Order, OrderStatus } from '../lib/types';
import { useFetch } from '../lib/useFetch';
import { toast, useConfig, useMyOrders } from '../store';
import { t } from '../lib/i18n';
import { inTelegram } from '../lib/telegram';

const STEPS: { s: OrderStatus; label: string; icon: IconName; text: string }[] = [
  { s: 'new', label: 'Buyurtma qabul qilindi', icon: 'receipt', text: 'Operator buyurtmangizni tasdiqlamoqda' },
  { s: 'preparing', label: 'Tayyorlanmoqda', icon: 'flame', text: 'Oshpazlarimiz taomingizni tayyorlashmoqda' },
  { s: 'handed_to_courier', label: 'Kuryerga berildi', icon: 'bag', text: 'Buyurtma qadoqlandi va kuryerga topshirildi' },
  { s: 'on_the_way', label: "Yo'lda", icon: 'truck', text: 'Kuryer sizga qarab kelmoqda' },
  { s: 'delivered', label: 'Yetkazildi', icon: 'check', text: 'Yoqimli ishtaha!' },
];

export default function OrderTrack() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const phone = params.get('phone') || '';
  const isNew = params.get('new') === '1';
  const config = useConfig((s) => s.config);
  const addOrder = useMyOrders((s) => s.add);
  const qs = new URLSearchParams();
  if (token) qs.set('token', token);
  if (phone) qs.set('phone', phone);
  const { data: order, error, loading, reload, setData } = useFetch<Order>(`/orders/${encodeURIComponent(code)}?${qs}`);
  const [busy, setBusy] = useState(false);

  // poll while order is active
  useEffect(() => {
    if (!order || order.status === 'delivered' || order.status === 'cancelled') return;
    const id = setInterval(() => document.visibilityState === 'visible' && reload(), 15000);
    return () => clearInterval(id);
  }, [order, reload]);

  useEffect(() => {
    if (order?.access_token) addOrder({ code: order.code, token: order.access_token, created_at: order.created_at, total: order.total });
  }, [order?.access_token, order?.code, order?.created_at, order?.total, addOrder]);

  if (loading && !order) {
    return (
      <div className="container-x max-w-3xl space-y-4 pt-6">
        <Skeleton className="h-40 rounded-4xl" />
        <Skeleton className="h-72 rounded-4xl" />
      </div>
    );
  }
  if (error?.status === 404) return <EmptyState icon="receipt" title={t('Buyurtma topilmadi')} text={t("Havola noto'g'ri yoki buyurtma sizga tegishli emas.")} action={<Link to="/orders" className="btn-dark">{t('Buyurtmani qidirish')}</Link>} />;
  if (error || !order) return <ErrorState message={error?.message ?? ''} onRetry={reload} />;

  const tokenQs = order.access_token ? `?token=${order.access_token}` : '';
  const cancel = async () => {
    if (!confirm(t('Buyurtmani bekor qilasizmi?'))) return;
    setBusy(true);
    try {
      setData(await api.post<Order>(`/orders/${order.code}/cancel${tokenQs}`));
      toast('Buyurtma bekor qilindi');
    } catch (e) {
      toast((e as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const pay = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ payment_url: string }>(`/orders/${order.code}/pay${tokenQs}`);
      window.location.href = r.payment_url;
    } catch (e) {
      toast((e as ApiError).message, 'error');
      setBusy(false);
    }
  };

  const steps = order.order_type === 'pickup' ? STEPS.filter((s) => s.s !== 'handed_to_courier' && s.s !== 'on_the_way') : STEPS;
  const currentIdx = steps.findIndex((s) => s.s === order.status);
  const historyAt = (s: OrderStatus) => order.history.find((h) => h.status === s)?.created_at;
  const cancelled = order.status === 'cancelled';
  const active = !cancelled && order.status !== 'delivered';
  const current = steps[currentIdx];

  return (
    <div className="container-x max-w-4xl pt-6">
      {isNew && (
        <div className="mb-5 flex items-center gap-3 rounded-3xl bg-emerald-600 p-4 text-white shadow-card animate-fade-up">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-white/20"><Icon name="check" size={22} strokeWidth={2.5} /></span>
          <div>
            <div className="font-semibold">{t('Rahmat! Buyurtmangiz qabul qilindi')}</div>
            <div className="text-sm text-white/80">{t('Ushbu sahifada holatini kuzatib boring')}</div>
          </div>
        </div>
      )}

      <div className="relative overflow-hidden rounded-4xl bg-night p-6 text-white sm:p-8">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-white/50">Buyurtma #{order.code}</div>
            <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{cancelled ? t('Buyurtma bekor qilindi') : current && t(current.label)}</h1>
            <p className="mt-1 text-sm text-white/60">{cancelled ? order.cancel_reason || t("Savollar bo'lsa, restoranga qo'ng'iroq qiling") : current && t(current.text)}</p>
          </div>
          {active && order.estimated_minutes != null && (
            <div className="rounded-2xl bg-white/10 px-4 py-3 text-center ring-1 ring-white/10">
              <div className="text-[11px] text-white/60">{t('Taxminan')}</div>
              <div className="text-2xl font-bold tabular-nums">~{order.estimated_minutes}<span className="text-sm font-medium"> {t('daq')}</span></div>
            </div>
          )}
        </div>

        {!cancelled && (
          <ol className="relative mt-8 grid gap-0" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
            {steps.map((s, i) => {
              const done = i <= currentIdx;
              const at = historyAt(s.s);
              return (
                <li key={s.s} className="relative flex flex-col items-center text-center">
                  {i > 0 && <span className={cn('absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2', i <= currentIdx ? 'bg-brand-500' : 'bg-white/15')} />}
                  <span
                    className={cn(
                      'relative z-10 grid h-10 w-10 place-items-center rounded-full ring-4 ring-ink transition',
                      done ? 'bg-brand-600 text-white' : 'bg-white/10 text-white/40',
                      i === currentIdx && active && 'animate-pulse'
                    )}
                  >
                    <Icon name={s.icon} size={18} />
                  </span>
                  <span className={cn('mt-2 hidden text-[11px] font-medium leading-tight sm:block', done ? 'text-white' : 'text-white/40')}>{t(s.label)}</span>
                  {at && <span className="mt-0.5 text-[10px] tabular-nums text-white/40">{time(at)}</span>}
                </li>
              );
            })}
          </ol>
        )}
        {active && (
          <p className="relative mt-6 flex items-center gap-2 text-xs text-white/50">
            <Spinner className="h-3 w-3" /> {t('Holat avtomatik yangilanadi')}
          </p>
        )}
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[1fr_320px] [&>*]:min-w-0">
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">{t('Tarkib')}</h2>
          <ul className="divide-y divide-line/5">
            {order.items.map((it) => (
              <li key={it.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                <FoodImage src={it.image} alt={it.name} width={160} className="h-14 w-14 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium">{it.name}</div>
                  <div className="truncate text-xs text-ink-3">
                    {it.quantity} × {money(it.unit_price)}
                    {[it.options.size?.name, ...(it.options.extras ?? []).map((e) => `+${e.name}`), it.options.sauce?.name].filter(Boolean).length > 0 &&
                      ` · ${[it.options.size?.name, ...(it.options.extras ?? []).map((e) => `+${e.name}`), it.options.sauce?.name].filter(Boolean).join(', ')}`}
                  </div>
                </div>
                <div className="text-sm font-semibold tabular-nums">{money(it.line_total)}</div>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1.5 border-t border-dashed border-line/10 pt-4 text-sm">
            <div className="flex justify-between"><span className="text-ink-3">{t('Mahsulotlar')}</span><span>{money(order.subtotal)}</span></div>
            {order.discount > 0 && <div className="flex justify-between"><span className="text-ink-3">Chegirma ({order.promo_code})</span><span className="text-emerald-600">−{money(order.discount)}</span></div>}
            {order.order_type === 'delivery' && <div className="flex justify-between"><span className="text-ink-3">{t('Yetkazib berish')}</span><span>{order.delivery_fee ? money(order.delivery_fee) : t('Bepul')}</span></div>}
            {order.bonus_used > 0 && <div className="flex justify-between"><span className="text-ink-3">{t('Bonus')}</span><span className="text-emerald-600">−{money(order.bonus_used)}</span></div>}
            <div className="flex justify-between pt-2 text-base font-bold"><span>{t('Jami')}</span><span>{money(order.total)}</span></div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="card space-y-3 p-5 text-sm">
            <div>
              <div className="text-xs text-ink-3">{order.order_type === 'delivery' ? t('Yetkazib berish manzili') : t('Olib ketish')}</div>
              <div className="font-medium">{order.order_type === 'delivery' ? order.address : order.branch ? `${order.branch.name} — ${order.branch.address}` : config?.restaurant.address}</div>
              {order.address_details && <div className="text-xs text-ink-3">{order.address_details}</div>}
            </div>
            <div>
              <div className="text-xs text-ink-3">{t("To'lov")}</div>
              <div className="flex items-center gap-2 font-medium">
                {t(PAYMENT_LABEL[order.payment_method])}
                <span className={cn('badge', order.payment_status === 'paid' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : order.payment_status === 'failed' ? 'bg-brand-50 text-brand-700 ring-brand-200' : 'bg-surface text-ink-3 ring-line/10')}>
                  {t(PAYMENT_STATUS_LABEL[order.payment_status])}
                </span>
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-3">{t('Vaqt')}</div>
              <div className="font-medium">{dateTime(order.created_at)}</div>
            </div>
            {order.comment && (
              <div>
                <div className="text-xs text-ink-3">{t('Izoh')}</div>
                <div>{order.comment}</div>
              </div>
            )}
          </div>
          {order.can_pay && (
            <button className="btn-primary w-full" onClick={pay} disabled={busy}>
              <Icon name="card" size={18} /> {t("{m} orqali to'lash", { m: t(PAYMENT_LABEL[order.payment_method]) })}
            </button>
          )}
          {config?.telegram?.bot && !inTelegram() && (order.access_token || token) && order.status !== 'delivered' && order.status !== 'cancelled' && (
            <a
              href={`https://t.me/${config.telegram.bot}?start=o_${order.code}_${(order.access_token || token).slice(0, 12)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn w-full bg-[#229ED9] text-white hover:bg-[#1c8cc2]"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.6-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.1 1.8 11.6c-1-.3-1-1 .2-1.5l18.5-7.1c.9-.3 1.6.2 1.4 1.3z" /></svg>
              {t("Holatni Telegram'da kuzatish")}
            </a>
          )}
          {config?.restaurant.phone && (
            <a href={`tel:${config.restaurant.phone.replace(/\s/g, '')}`} className="btn-ghost w-full">
              <Icon name="phone" size={18} /> {t("Restoranga qo'ng'iroq")}
            </a>
          )}
          {order.can_cancel && (
            <button className="btn-soft w-full text-brand-700" onClick={cancel} disabled={busy}>
              {t('Buyurtmani bekor qilish')}
            </button>
          )}
          {order.bonus_earned > 0 && !cancelled && (
            <p className="rounded-2xl bg-amber-50 p-4 text-xs text-amber-900">
              <Icon name="gift" size={14} className="mr-1 inline" />
              {order.status === 'delivered' ? t('{sum} bonus hisobingizga tushdi', { sum: money(order.bonus_earned) }) : t('Yetkazilgach {sum} bonus olasiz', { sum: money(order.bonus_earned) })}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
