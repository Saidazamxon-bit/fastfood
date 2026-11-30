import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { Wordmark } from '../components/Brand';
import { Field, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { cn, dateTime, isValidPhone, maskPhone, money } from '../lib/format';
import type { User } from '../lib/types';
import { toast, useAuth, useMyOrders } from '../store';
import { t } from '../lib/i18n';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="container-x flex justify-center pt-8">
      <div className="w-full max-w-md">
        <div className="card overflow-hidden p-6 sm:p-8">
          <div className="-mx-6 -mt-6 mb-2 bg-night px-6 py-6 text-center sm:-mx-8 sm:-mt-8"><Wordmark tagline className="text-[44px]" /></div>
          <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-ink-3">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, setSession } = useAuth();
  const [phone, setPhone] = useState('+998');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from || '/account';

  if (user) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isValidPhone(phone)) return setError("Telefon raqamni to'liq kiriting");
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<{ token: string; user: User }>('/auth/login', { phone, password });
      setSession(r.token, r.user);
      toast(t('Xush kelibsiz, {name}!', { name: r.user.name.split(' ')[0] }), 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t('Kirish')} subtitle={t('Bonuslar, sevimlilar va buyurtmalar tarixi uchun hisobingizga kiring')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t('Telefon raqam')}>
          <input className="input" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" autoComplete="tel" autoFocus />
        </Field>
        <Field label={t('Parol')}>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </Field>
        {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700" role="alert">{t(error)}</p>}
        <button className="btn-primary w-full py-3.5" disabled={busy || !password}>{busy && <Spinner />} {t('Kirish')}</button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-3">
        {t("Hisobingiz yo'qmi?")} <Link to="/register" state={location.state} className="font-semibold text-brand-600">{t("Ro'yxatdan o'tish")}</Link>
      </p>
    </AuthShell>
  );
}

export function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, setSession } = useAuth();
  const [form, setForm] = useState({ name: '', phone: '+998', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const from = (location.state as { from?: string } | null)?.from || '/account';

  if (user) return <Navigate to={from} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = 'Ismingizni kiriting';
    if (!isValidPhone(form.phone)) errs.phone = "Telefon raqamni to'liq kiriting";
    if (form.password.length < 8) errs.password = 'Kamida 8 ta belgi';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<{ token: string; user: User }>('/auth/register', form);
      setSession(r.token, r.user);
      toast("Ro'yxatdan o'tdingiz! Har buyurtmadan bonus oling", 'success');
      navigate(from, { replace: true });
    } catch (err) {
      const e2 = err as ApiError;
      setErrors(e2.errors);
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t("Ro'yxatdan o'tish")} subtitle={t('Bir daqiqada hisob oching va har buyurtmadan keshbek oling')}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t('Ismingiz')} error={errors.name}>
          <input className={cn('input', errors.name && 'input-error')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" maxLength={100} />
        </Field>
        <Field label={t('Telefon raqam')} error={errors.phone}>
          <input className={cn('input', errors.phone && 'input-error')} value={form.phone} onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })} inputMode="tel" autoComplete="tel" />
        </Field>
        <Field label={t('Parol')} error={errors.password} hint={t('Kamida 8 ta belgi')}>
          <input className={cn('input', errors.password && 'input-error')} type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" maxLength={72} />
        </Field>
        {error && !Object.keys(errors).length && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700" role="alert">{t(error)}</p>}
        <button className="btn-primary w-full py-3.5" disabled={busy}>{busy && <Spinner />} {t("Ro'yxatdan o'tish")}</button>
      </form>
      <p className="mt-6 text-center text-sm text-ink-3">
        {t('Hisobingiz bormi?')} <Link to="/login" state={location.state} className="font-semibold text-brand-600">{t('Kirish')}</Link>
      </p>
    </AuthShell>
  );
}

/** Guest order lookup + recently placed orders on this device */
export function OrdersLookup() {
  const navigate = useNavigate();
  const orders = useMyOrders((s) => s.orders);
  const user = useAuth((s) => s.user);
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('+998');

  if (user) return <Navigate to="/account/orders" replace />;

  return (
    <div className="container-x max-w-2xl pt-6">
      <h1 className="text-3xl font-bold tracking-tight">{t('Buyurtmalarim')}</h1>

      {orders.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-3 text-sm font-semibold text-ink-3">{t('Shu qurilmadan berilgan buyurtmalar')}</h2>
          <div className="space-y-2">
            {orders.map((o) => (
              <Link key={o.code} to={`/order/${o.code}?token=${o.token}`} className="flex items-center gap-4 rounded-3xl bg-card p-4 shadow-card transition hover:shadow-lift">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-surface"><Icon name="receipt" size={20} /></span>
                <span className="flex-1">
                  <span className="block font-semibold">#{o.code}</span>
                  <span className="text-xs text-ink-3">{dateTime(o.created_at)}</span>
                </span>
                <span className="font-semibold">{money(o.total)}</span>
                <Icon name="right" size={18} className="text-ink-4" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="card mt-6 p-6">
        <h2 className="font-semibold">{t('Buyurtmani kuzatish')}</h2>
        <p className="mt-1 text-sm text-ink-3">{t('Buyurtma raqami va telefon raqamingizni kiriting')}</p>
        <form
          className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.trim() && isValidPhone(phone)) navigate(`/order/${code.trim().toUpperCase().replace('#', '')}?phone=${encodeURIComponent(phone)}`);
          }}
        >
          <input className="input uppercase" placeholder={t('Masalan: K7M2QX')} value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} aria-label={t('Buyurtma raqami')} />
          <input className="input" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} inputMode="tel" aria-label={t('Telefon raqam')} />
          <button className="btn-dark" disabled={!code.trim() || !isValidPhone(phone)}>{t('Qidirish')}</button>
        </form>
      </section>

      <div className="mt-6 rounded-3xl bg-night p-6 text-white">
        <h3 className="font-semibold">{t('Hisob oching — tarix doim saqlanadi')}</h3>
        <p className="mt-1 text-sm text-white/60">{t('Barcha buyurtmalar, bonuslar va saqlangan manzillar bir joyda.')}</p>
        <Link to="/register" className="btn-primary mt-4">{t("Ro'yxatdan o'tish")}</Link>
      </div>
    </div>
  );
}
