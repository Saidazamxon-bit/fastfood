import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Icon, { type IconName } from '../components/Icon';
import { Field, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { cn, isValidPhone, maskPhone, money } from '../lib/format';
import type { Address, Order, PaymentMethod } from '../lib/types';
import { quoteBody, useQuote } from '../lib/useQuote';
import { useFetch } from '../lib/useFetch';
import { toast, useAddress, useAuth, useCart, useConfig, useMyOrders } from '../store';
import { OrderTypeToggle, Summary } from './Cart';
import { t } from '../lib/i18n';
import { usePickupBranch } from '../components/Branches';

const PAYMENTS: { v: PaymentMethod; label: string; text: string; icon: IconName }[] = [
  { v: 'cash', label: 'Naqd pul', text: 'Kuryerga yoki kassada', icon: 'cash' },
  { v: 'card_courier', label: 'Karta orqali', text: 'Kuryer terminali (Uzcard/Humo)', icon: 'card' },
  { v: 'click', label: 'Click', text: 'Onlayn to\'lov', icon: 'card' },
  { v: 'payme', label: 'Payme', text: 'Onlayn to\'lov', icon: 'card' },
];

export default function Checkout() {
  const navigate = useNavigate();
  const { lines, orderType, promoCode, useBonus, clear, openBranches } = useCart();
  const branch = usePickupBranch();
  const { current: address, openPicker, set: setAddress } = useAddress();
  const { user, token } = useAuth();
  const config = useConfig((s) => s.config);
  const addOrder = useMyOrders((s) => s.add);
  const saved = useFetch<Address[]>(user ? '/account/addresses' : null);

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user ? maskPhone(user.phone) : '+998');
  const [details, setDetails] = useState(address?.details ?? '');
  const [comment, setComment] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { quote, error: quoteError, loading } = useQuote({ lines, orderType, lat: address?.lat, lng: address?.lng, promoCode, useBonus }, token);

  useEffect(() => setDetails(address?.details ?? ''), [address?.details]);

  if (!lines.length && !submitting) return <Navigate to="/cart" replace />;

  const closed = config && !config.is_open;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.customer_name = 'Ismingizni kiriting';
    if (!isValidPhone(phone)) errs.customer_phone = 'Telefon raqamni to\'liq kiriting';
    if (orderType === 'delivery' && !address) errs.address = 'Manzilni tanlang';
    setErrors(errs);
    if (Object.keys(errs).length || !quote) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await api.post<{ order: Order; payment_url?: string }>('/orders', {
        ...quoteBody({ lines, orderType, lat: address?.lat, lng: address?.lng, promoCode, useBonus }),
        customer_name: name.trim(),
        customer_phone: phone,
        address: orderType === 'delivery' ? address?.address : undefined,
        address_details: orderType === 'delivery' ? details.trim() || undefined : undefined,
        comment: comment.trim() || undefined,
        payment_method: payment,
        expected_total: quote.total,
      });
      const o = res.order;
      addOrder({ code: o.code, token: o.access_token!, created_at: o.created_at, total: o.total });
      if (orderType === 'delivery' && address) setAddress({ ...address, details: details.trim() });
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
        setFormError('Buyurtma yuborilmadi. Qayta urinib ko\'ring.');
      }
    }
  };

  return (
    <form onSubmit={submit} className="container-x pt-6" noValidate>
      <div className="flex items-center gap-3">
        <Link to="/cart" className="btn-icon bg-card shadow-card" aria-label={t('Savatchaga qaytish')}><Icon name="left" size={20} /></Link>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('Buyurtmani rasmiylashtirish')}</h1>
      </div>

      {closed && (
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-night p-4 text-sm text-white">
          <Icon name="clock" size={20} className="text-flame-400" /> {t('Restoran hozir yopiq — buyurtmani ish vaqtida yuborishingiz mumkin.')}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px] [&>*]:min-w-0">
        <div className="space-y-4">
          <section className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold"><span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs text-paper">1</span> {t("Aloqa ma'lumotlari")}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t('Ismingiz')} error={errors.customer_name}>
                <input className={cn('input', errors.customer_name && 'input-error')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} />
              </Field>
              <Field label={t('Telefon raqam')} error={errors.customer_phone}>
                <input className={cn('input', errors.customer_phone && 'input-error')} value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" autoComplete="tel" />
              </Field>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold"><span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs text-paper">2</span> {t('Qabul qilish usuli')}</h2>
            <OrderTypeToggle />
            {orderType === 'delivery' ? (
              <div className="mt-4 space-y-3">
                {saved.data && saved.data.length > 0 && (
                  <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1">
                    {saved.data.map((a) => (
                      <button
                        type="button"
                        key={a.id}
                        onClick={() => setAddress({ address: a.address, lat: a.lat, lng: a.lng, details: a.details ?? '' })}
                        className={cn('chip ring-1', address?.address === a.address ? 'bg-ink text-paper ring-ink' : 'bg-card ring-line/10 hover:bg-surface')}
                      >
                        <Icon name="pin" size={14} /> {a.label}
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" onClick={openPicker} className={cn('flex w-full items-center gap-3 rounded-2xl bg-surface p-4 text-left transition hover:bg-surface-2', errors.address && 'ring-2 ring-brand-500')}>
                  <Icon name="pin" size={20} className="text-brand-600" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{address?.address || t('Xaritadan manzilni tanlang')}</span>
                    {address?.lat && <span className="text-xs text-ink-3">{t('Xaritada belgilangan')}</span>}
                  </span>
                  <span className="text-xs font-semibold text-brand-600">{address ? t("O'zgartirish") : t('Tanlash')}</span>
                </button>
                {errors.address && <p className="text-xs text-brand-700">{t(errors.address)}</p>}
                <Field label={t("Podyezd, qavat, xonadon, mo'ljal")}>
                  <input className="input" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={255} placeholder={t('Masalan: 2-podyezd, 5-qavat, 24-xonadon')} />
                </Field>
              </div>
            ) : (
              <button type="button" onClick={() => openBranches(true)} className="mt-4 flex w-full items-center gap-3 rounded-2xl bg-surface p-4 text-left text-sm transition hover:bg-surface-2">
                <Icon name="store" size={18} className="shrink-0 text-brand-600" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-ink-3">{t('Buyurtmani shu yerdan olib ketasiz:')}</span>
                  <span className="block font-semibold">{branch?.name}</span>
                  <span className="block text-ink-2">{branch?.address}</span>
                </span>
                <span className="text-xs font-semibold text-brand-600">{t("O'zgartirish")}</span>
              </button>
            )}
            <div className="mt-3">
              <Field label={t('Izoh (ixtiyoriy)')}>
                <textarea className="input min-h-[80px] resize-y" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} placeholder={t("Masalan: piyozsiz, eshik qo'ng'irog'i ishlamaydi")} />
              </Field>
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-4 flex items-center gap-2 font-semibold"><span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs text-paper">3</span> {t("To'lov usuli")}</h2>
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={t("To'lov usuli")}>
              {PAYMENTS.map((p) => {
                const available = config ? config.payments[p.v] : p.v === 'cash' || p.v === 'card_courier';
                return (
                  <button
                    type="button"
                    key={p.v}
                    role="radio"
                    aria-checked={payment === p.v}
                    disabled={!available}
                    onClick={() => setPayment(p.v)}
                    className={cn(
                      'flex items-center gap-3 rounded-2xl p-4 text-left ring-1 transition disabled:cursor-not-allowed disabled:opacity-50',
                      payment === p.v ? 'bg-brand-50 ring-2 ring-brand-500' : 'bg-card ring-line/10 hover:bg-surface'
                    )}
                  >
                    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', p.v === 'click' ? 'bg-sky-500 text-white' : p.v === 'payme' ? 'bg-teal-500 text-white' : 'bg-surface text-ink')}>
                      {p.v === 'click' ? <b className="text-xs">click</b> : p.v === 'payme' ? <b className="text-[11px]">payme</b> : <Icon name={p.icon} size={20} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{t(p.label)}</span>
                      <span className="block text-xs text-ink-3">{available ? t(p.text) : t('Tez orada ulanadi')}</span>
                    </span>
                    {payment === p.v && <Icon name="check" size={18} className="text-brand-600" strokeWidth={2.5} />}
                  </button>
                );
              })}
            </div>
            {(payment === 'click' || payment === 'payme') && (
              <p className="mt-3 text-xs text-ink-3">{t("Tasdiqlagandan so'ng to'lov sahifasiga o'tasiz. Buyurtma to'lov tasdiqlangach \"To'langan\" bo'ladi.")}</p>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          <div className="card p-5">
            <h2 className="mb-3 font-semibold">{t('Buyurtmangiz')}</h2>
            <ul className="mb-4 space-y-2 border-b border-line/5 pb-4">
              {(quote?.items ?? []).map((l, i) => (
                <li key={i} className="flex justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium">{l.quantity} × </span>
                    {l.name}
                    {(l.options.size || l.options.extras.length > 0 || l.options.sauce) && (
                      <span className="block truncate text-xs text-ink-4">
                        {[l.options.size?.name, ...l.options.extras.map((e) => `+${e.name}`), l.options.sauce?.name].filter(Boolean).join(', ')}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 tabular-nums">{money(l.line_total)}</span>
                </li>
              ))}
            </ul>
            {quoteError ? <p className="text-sm font-medium text-brand-700">{t(quoteError.message)}</p> : <Summary quote={quote} loading={loading} />}
            {formError && <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700" role="alert">{t(formError)}</p>}
            <button type="submit" className="btn-primary mt-4 w-full py-3.5 text-base" disabled={submitting || !quote || !!quoteError || !quote.can_order || !!closed}>
              {submitting ? <Spinner /> : <Icon name="check" size={18} />}
              {submitting ? 'Yuborilmoqda...' : `Tasdiqlash${quote ? ` · ${money(quote.total)}` : ''}`}
            </button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-4">{t('Narxlar server tomonidan qayta tekshiriladi. Tasdiqlash orqali siz buyurtma shartlariga rozilik bildirasiz.')}</p>
          </div>
        </aside>
      </div>
    </form>
  );
}
