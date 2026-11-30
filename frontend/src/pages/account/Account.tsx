import { useState, type FormEvent } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AddressPickerBody } from '../../components/AddressPicker';
import Icon, { type IconName } from '../../components/Icon';
import { ProductGrid } from '../../components/ProductCard';
import { EmptyState, ErrorState, Field, FoodImage, Sheet, Skeleton, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn, dateTime, formatPhone, money, STATUS_LABEL, STATUS_TONE } from '../../lib/format';
import type { Address, Order, Paginated, ProductListItem, User } from '../../lib/types';
import { useFetch } from '../../lib/useFetch';
import { toast, useAuth, useConfig } from '../../store';
import ThemeSwitcher from '../../components/ThemeSwitcher';
import LangSwitcher from '../../components/LangSwitcher';
import { t } from '../../lib/i18n';
import { CITIES, usePrefs } from '../../lib/prefs';

/** Language and city — the same choices made during onboarding, editable any time */
function RegionCard() {
  const { lang, city, setCity } = usePrefs();
  return (
    <div className="card grid gap-5 p-6 sm:grid-cols-2 lg:col-span-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">{t('Til')}</h2>
          <p className="text-sm text-ink-3">O'zbekcha · Русский · English</p>
        </div>
        <LangSwitcher />
      </div>
      <label className="flex flex-wrap items-center justify-between gap-3">
        <span>
          <span className="block font-semibold">{t('Shahar')}</span>
          <span className="block text-sm text-ink-3">{t('Yetkazib berish hududini aniqlash uchun')}</span>
        </span>
        <select value={city} onChange={(e) => setCity(e.target.value)} className="input w-auto min-w-[11rem] rounded-full py-2" aria-label={t('Shahar')}>
          {CITIES.map((c) => (
            <option key={c.id} value={c.id}>{c.name[lang]}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

const TABS: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/account', label: 'Profil', icon: 'user', end: true },
  { to: '/account/orders', label: 'Buyurtmalar', icon: 'receipt' },
  { to: '/account/favorites', label: 'Sevimlilar', icon: 'heart' },
  { to: '/account/bonuses', label: 'Bonuslar', icon: 'gift' },
  { to: '/account/addresses', label: 'Manzillar', icon: 'pin' },
];

export default function AccountLayout() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return (
    <div className="container-x pt-6">
      <div className="flex items-center gap-4">
        <div className="grid h-16 w-16 place-items-center rounded-3xl bg-ink text-2xl font-bold text-paper">{user.name.charAt(0).toUpperCase()}</div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold tracking-tight">{user.name}</h1>
          <p className="text-sm text-ink-3">{formatPhone(user.phone)}</p>
        </div>
        <Link to="/account/bonuses" className="hidden rounded-3xl bg-card px-5 py-3 text-right shadow-card sm:block">
          <div className="text-xs text-ink-3">{t('Bonus balansi')}</div>
          <div className="text-lg font-bold text-brand-600">{money(user.bonus_balance)}</div>
        </Link>
      </div>

      <nav className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4" aria-label={t('Kabinet')}>
        {TABS.map((x) => (
          <NavLink key={x.to} to={x.to} end={x.end} className={({ isActive }) => cn('chip', isActive ? 'bg-ink text-paper' : 'bg-card text-ink-2 shadow-card hover:bg-surface-2')}>
            <Icon name={x.icon} size={16} /> {t(x.label)}
          </NavLink>
        ))}
        <button onClick={logout} className="chip bg-card text-brand-700 shadow-card hover:bg-brand-50">
          <Icon name="logout" size={16} /> {t('Chiqish')}
        </button>
      </nav>

      <div className="mt-6">
        <Outlet />
      </div>
    </div>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({ name: user?.name ?? '', email: user?.email ?? '' });
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'profile' | 'pw' | null>(null);
  if (!user) return null;

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setBusy('profile');
    setErrors({});
    try {
      setUser(await api.put<User>('/account/profile', { name: form.name, email: form.email || null }));
      toast('Profil saqlandi', 'success');
    } catch (err) {
      setErrors((err as ApiError).errors);
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(null);
    }
  };
  const savePw = async (e: FormEvent) => {
    e.preventDefault();
    setBusy('pw');
    setErrors({});
    try {
      await api.put('/account/password', pw);
      setPw({ current_password: '', new_password: '' });
      toast('Parol yangilandi', 'success');
    } catch (err) {
      setErrors((err as ApiError).errors);
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="grid gap-3 sm:grid-cols-3 lg:col-span-3">
        {[
          { label: 'Buyurtmalar', value: String(user.orders_count), icon: 'receipt' as const, to: '/account/orders' },
          { label: 'Bonus balansi', value: money(user.bonus_balance), icon: 'gift' as const, to: '/account/bonuses' },
          { label: 'Sevimlilar', value: String(user.favorites.length), icon: 'heart' as const, to: '/account/favorites' },
        ].map((s) => (
          <Link key={s.label} to={s.to} className="card flex items-center gap-4 p-5 transition hover:shadow-lift">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name={s.icon} size={20} /></span>
            <span>
              <span className="block text-xs text-ink-3">{t(s.label)}</span>
              <span className="text-lg font-bold">{s.value}</span>
            </span>
          </Link>
        ))}
      </div>
      <form onSubmit={saveProfile} className="card space-y-4 p-6 lg:col-span-2">
        <h2 className="font-semibold">{t("Shaxsiy ma'lumotlar")}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('Ism')} error={errors.name}>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={100} />
          </Field>
          <Field label={t('Email (ixtiyoriy)')} error={errors.email}>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} maxLength={150} />
          </Field>
          <Field label={t('Telefon')} hint={t("Raqamni o'zgartirish uchun qo'llab-quvvatlashga yozing")}>
            <input className="input opacity-70" value={formatPhone(user.phone)} disabled />
          </Field>
        </div>
        <button className="btn-dark" disabled={busy === 'profile'}>{busy === 'profile' && <Spinner />} {t('Saqlash')}</button>
      </form>
      <form onSubmit={savePw} className="card space-y-4 p-6">
        <h2 className="font-semibold">{t("Parolni o'zgartirish")}</h2>
        <Field label={t('Joriy parol')} error={errors.current_password}>
          <input className="input" type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} autoComplete="current-password" />
        </Field>
        <Field label={t('Yangi parol')} error={errors.new_password} hint={t('Kamida 8 ta belgi')}>
          <input className="input" type="password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} autoComplete="new-password" />
        </Field>
        <button className="btn-ghost" disabled={busy === 'pw' || !pw.current_password || pw.new_password.length < 8}>{busy === 'pw' && <Spinner />} {t('Yangilash')}</button>
      </form>
      <div className="card flex flex-wrap items-center justify-between gap-3 p-6 lg:col-span-3">
        <div>
          <h2 className="font-semibold">{t("Ko'rinish")}</h2>
          <p className="text-sm text-ink-3">{t('Kun, tun yoki telefoningiz sozlamasiga mos')}</p>
        </div>
        <ThemeSwitcher labels />
      </div>
      <RegionCard />
    </div>
  );
}

export function OrdersHistory() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useFetch<Paginated<Order>>(`/account/orders?page=${page}`);
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  if (loading && !data) return <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-28 rounded-3xl" />)}</div>;
  if (!data?.data.length) return <EmptyState icon="receipt" title={t("Hali buyurtma yo'q")} text={t('Birinchi buyurtmangizni bering va bonus oling.')} action={<Link to="/menu" className="btn-primary">{t("Menyuga o'tish")}</Link>} />;
  const pages = Math.ceil(data.meta.total / data.meta.per_page);
  return (
    <div className="space-y-3">
      {data.data.map((o) => (
        <Link key={o.id} to={`/order/${o.code}?token=${o.access_token}`} className="card block p-4 transition hover:shadow-lift sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="font-semibold">#{o.code}</span>
              <span className={cn('badge', STATUS_TONE[o.status])}>{t(STATUS_LABEL[o.status])}</span>
            </div>
            <span className="text-xs text-ink-3">{dateTime(o.created_at)}</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex -space-x-3">
              {o.items.slice(0, 4).map((it) => (
                <FoodImage key={it.id} src={it.image} alt={it.name} width={120} className="h-11 w-11 rounded-full ring-2 ring-card" />
              ))}
              {o.items.length > 4 && <span className="grid h-11 w-11 place-items-center rounded-full bg-surface text-xs font-semibold ring-2 ring-card">+{o.items.length - 4}</span>}
            </div>
            <div className="text-right">
              <div className="text-xs text-ink-3">{o.items.reduce((n, i) => n + i.quantity, 0)} ta mahsulot</div>
              <div className="font-bold">{money(o.total)}</div>
            </div>
          </div>
        </Link>
      ))}
      {pages > 1 && (
        <div className="flex justify-center gap-2 pt-2">
          <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>{t('Oldingi')}</button>
          <span className="px-3 py-2 text-sm text-ink-3">{page} / {pages}</span>
          <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>{t('Keyingi')}</button>
        </div>
      )}
    </div>
  );
}

export function Favorites() {
  const favIds = useAuth((s) => s.user?.favorites.join(','));
  const { data, error, loading, reload } = useFetch<ProductListItem[]>('/account/favorites', [favIds]);
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  if (data && !data.length) return <EmptyState icon="heart" title={t("Sevimlilar bo'sh")} text={t("Taom kartasidagi ♥ belgisini bosib, sevimlilarga qo'shing.")} action={<Link to="/menu" className="btn-primary">{t("Menyuga o'tish")}</Link>} />;
  return <ProductGrid products={data} loading={loading} count={4} />;
}

export function Bonuses() {
  const config = useConfig((s) => s.config);
  const { data, error, reload } = useFetch<{ balance: number; pending: number; transactions: { id: number; amount: number; type: string; note: string | null; created_at: string; order_code: string | null }[] }>('/account/bonuses');
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="relative overflow-hidden rounded-4xl bg-night p-6 text-white">
        <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-brand-600/50 blur-2xl" />
        <div className="relative">
          <div className="text-sm text-white/60">{t('Bonus balansi')}</div>
          <div className="mt-1 text-4xl font-bold">{data ? money(data.balance) : '—'}</div>
          {!!data?.pending && <div className="mt-2 text-sm text-white/60">+{money(data.pending)} faol buyurtmalar yetkazilgach</div>}
          <ul className="mt-6 space-y-2 text-sm text-white/80">
            <li className="flex gap-2"><Icon name="check" size={16} className="text-brand-500" /> Har buyurtmadan {config?.bonus.percent ?? 5}% keshbek</li>
            <li className="flex gap-2"><Icon name="check" size={16} className="text-brand-500" /> Buyurtmaning {config?.bonus.max_spend_percent ?? 30}% gacha bonus bilan to'lash</li>
            <li className="flex gap-2"><Icon name="check" size={16} className="text-brand-500" /> 1 bonus = 1 so'm</li>
          </ul>
        </div>
      </div>
      <div className="card p-5 lg:col-span-2">
        <h2 className="mb-3 font-semibold">{t('Tarix')}</h2>
        {!data ? (
          <Skeleton className="h-40" />
        ) : !data.transactions.length ? (
          <p className="py-10 text-center text-sm text-ink-3">{t("Hali bonus harakatlari yo'q")}</p>
        ) : (
          <ul className="divide-y divide-line/5">
            {data.transactions.map((tx) => (
              <li key={tx.id} className="flex items-center gap-3 py-3">
                <span className={cn('grid h-10 w-10 place-items-center rounded-2xl', tx.amount > 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-brand-50 text-brand-600')}>
                  <Icon name={tx.amount > 0 ? 'plus' : 'minus'} size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{tx.note ? t(tx.note) : tx.amount > 0 ? t('Keshbek') : t("To'lov")}</div>
                  <div className="text-xs text-ink-3">{dateTime(tx.created_at)}{tx.order_code && ` · #${tx.order_code}`}</div>
                </div>
                <span className={cn('font-semibold tabular-nums', tx.amount > 0 ? 'text-emerald-600' : 'text-ink')}>{tx.amount > 0 ? '+' : ''}{money(tx.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function Addresses() {
  const { data, error, loading, reload, setData } = useFetch<Address[]>('/account/addresses');
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [label, setLabel] = useState('Uy');

  const remove = async (a: Address) => {
    if (!confirm(t("\"{label}\" manzilini o'chirasizmi?", { label: t(a.label) }))) return;
    try {
      await api.del(`/account/addresses/${a.id}`);
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };
  const makeDefault = async (a: Address) => {
    try {
      await api.put(`/account/addresses/${a.id}`, { ...a, is_default: true });
      setData((d) => d?.map((x) => ({ ...x, is_default: x.id === a.id })) ?? null);
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };

  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {loading && !data && Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="h-32 rounded-3xl" />)}
        {data?.map((a) => (
          <div key={a.id} className="card flex flex-col p-5">
            <div className="flex items-center gap-2">
              <Icon name="pin" size={18} className="text-brand-600" />
              <span className="font-semibold">{t(a.label)}</span>
              {a.is_default && <span className="badge bg-ink text-paper ring-ink">{t('Asosiy')}</span>}
            </div>
            <p className="mt-2 text-sm text-ink-2">{a.address}</p>
            {a.details && <p className="text-xs text-ink-3">{a.details}</p>}
            <div className="mt-auto flex gap-2 pt-4">
              <button className="btn-soft btn-sm" onClick={() => { setLabel(a.label); setEditing(a); }}><Icon name="edit" size={14} /> {t('Tahrirlash')}</button>
              {!a.is_default && <button className="btn-soft btn-sm" onClick={() => makeDefault(a)}>{t('Asosiy qilish')}</button>}
              <button className="btn-icon ml-auto h-8 w-8 text-ink-4 hover:bg-surface hover:text-brand-600" onClick={() => remove(a)} aria-label={t("O'chirish")}><Icon name="trash" size={16} /></button>
            </div>
          </div>
        ))}
        <button onClick={() => { setLabel('Uy'); setEditing('new'); }} className="grid min-h-[8rem] place-items-center rounded-3xl border-2 border-dashed border-line/10 text-sm font-medium text-ink-3 transition hover:border-brand-500 hover:text-brand-600">
          <span className="flex items-center gap-2"><Icon name="plus" size={18} /> {t('Yangi manzil')}</span>
        </button>
      </div>

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? t('Yangi manzil') : t('Manzilni tahrirlash')}>
        {editing && (
          <>
            <div className="flex gap-2 px-5 pt-4">
              {['Uy', 'Ish', 'Boshqa'].map((l) => (
                <button key={l} type="button" onClick={() => setLabel(l)} className={cn('chip py-2', label === l ? 'bg-ink text-paper' : 'bg-surface')}>{t(l)}</button>
              ))}
            </div>
            <AddressPickerBody
              initial={editing === 'new' ? null : { address: editing.address, lat: editing.lat, lng: editing.lng, details: editing.details ?? '' }}
              onConfirm={async (a) => {
                const body = { label, address: a.address, lat: a.lat, lng: a.lng, details: a.details || null };
                try {
                  if (editing === 'new') await api.post('/account/addresses', body);
                  else await api.put(`/account/addresses/${editing.id}`, body);
                  setEditing(null);
                  reload();
                  toast('Manzil saqlandi', 'success');
                } catch (e) {
                  toast((e as ApiError).message, 'error');
                }
              }}
            />
          </>
        )}
      </Sheet>
    </div>
  );
}
