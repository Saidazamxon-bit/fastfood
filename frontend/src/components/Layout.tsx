import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn, money } from '../lib/format';
import { cartCount, cartEstimate, useAddress, useAuth, useCart, useConfig } from '../store';
import { t } from '../lib/i18n';
import AddressPicker from './AddressPicker';
import { BranchSheet, usePickupBranch } from './Branches';
import Icon, { type IconName } from './Icon';
import { BrandLink } from './Brand';
import ThemeSwitcher from './ThemeSwitcher';
import LangSwitcher from './LangSwitcher';
import { InstallPrompt, OfflineBanner } from '../pwa/Pwa';

/** Wordmark for dark surfaces (footer) */
export function Logo() {
  return <BrandLink className="text-[40px]" />;
}

/** Delivery / pickup switch — shared with the cart and checkout */
function ModeToggle({ className }: { className?: string }) {
  const { orderType, setOrderType } = useCart();
  const config = useConfig((x) => x.config);
  const opts = [
    { v: 'delivery' as const, label: t('Yetkazib berish'), enabled: config?.delivery.enabled ?? true },
    { v: 'pickup' as const, label: t('Olib ketish'), enabled: config?.delivery.pickup_enabled ?? true },
  ];
  return (
    <div role="radiogroup" aria-label={t('Buyurtma turi')} className={cn('relative grid grid-cols-2 rounded-full bg-surface p-1 ring-1 ring-line/5', className)}>
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-card shadow-sm ring-1 ring-line/5 transition-transform duration-300', orderType === 'pickup' && 'translate-x-full')}
      />
      {opts.map((o) => (
        <button
          key={o.v}
          role="radio"
          aria-checked={orderType === o.v}
          disabled={!o.enabled}
          onClick={() => setOrderType(o.v)}
          className={cn('relative z-10 truncate rounded-full px-2 py-1.5 text-[13px] font-semibold transition disabled:opacity-40', orderType === o.v ? 'text-ink' : 'text-ink-3')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function AddressRow({ compact = false }: { compact?: boolean }) {
  const { current, openPicker } = useAddress();
  const orderType = useCart((x) => x.orderType);
  const openBranches = useCart((x) => x.openBranches);
  const branch = usePickupBranch();
  const pickup = orderType === 'pickup';
  return (
    <button
      onClick={() => (pickup ? openBranches(true) : openPicker())}
      className={cn('group flex min-w-0 items-center gap-2 text-left', compact ? 'w-full' : 'max-w-[18rem]')}
      aria-label={pickup ? t('Olib ketish manzili') : t('Yetkazib berish manzilini tanlash')}
    >
      <Icon name={pickup ? 'store' : 'pin'} size={16} className="shrink-0 text-brand-600" />
      {compact ? (
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[11px] text-ink-3">{pickup ? t('Olib ketish manzili') : t('Yetkazib berish manzili')}</span>
          <span className="block truncate text-[13.5px] font-semibold">{pickup ? branch?.address : current?.address || t('Manzilni tanlang')}</span>
        </span>
      ) : (
        <span className="min-w-0 truncate text-[13px]">
          <span className="text-ink-3">{pickup ? t('Restoran') : t('Manzil')}: </span>
          <span className="font-semibold">{pickup ? branch?.address : current?.address || t('Manzilni tanlang')}</span>
        </span>
      )}
      <Icon name="down" size={14} className="shrink-0 text-ink-3 transition group-hover:translate-y-0.5" />
    </button>
  );
}

function SearchBox() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/menu?q=${encodeURIComponent(q.trim())}` : '/menu');
  };
  return (
    <form onSubmit={submit} className="relative w-full max-w-[15rem]" role="search">
      <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Taom qidirish')} className="input rounded-full py-2.5 pl-11" aria-label={t('Taom qidirish')} />
    </form>
  );
}

function Avatar() {
  const user = useAuth((s) => s.user);
  return (
    <Link
      to={user ? '/account' : '/login'}
      className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full font-semibold transition active:scale-95', user ? 'bg-brand-600 text-white' : 'bg-surface text-ink-2 ring-1 ring-line/5')}
      aria-label={user ? t('Profil') : t('Kirish')}
    >
      {user ? user.name.charAt(0).toUpperCase() : <Icon name="user" size={20} />}
    </Link>
  );
}

function Header() {
  const lines = useCart((s) => s.lines);
  const lastAddedAt = useCart((s) => s.lastAddedAt);
  const user = useAuth((s) => s.user);
  const count = cartCount(lines);
  const [scrolled, setScrolled] = useState(false);
  const [bump, setBump] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    if (!lastAddedAt) return;
    setBump(true);
    const t = setTimeout(() => setBump(false), 400);
    return () => clearTimeout(t);
  }, [lastAddedAt]);

  const navCls = ({ isActive }: { isActive: boolean }) =>
    cn('whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition', isActive ? 'bg-brand-50 text-brand-600' : 'text-ink-2 hover:bg-surface');

  return (
    <header
      className={cn(
        'sticky top-0 z-[700] bg-card/95 pt-safe backdrop-blur-xl transition-[box-shadow,border-color]',
        scrolled ? 'border-b border-line/5 shadow-[0_6px_20px_-14px_rgba(0,0,0,.35)]' : 'border-b border-transparent'
      )}
    >
      {/* phone: logo · address · profile, then the full-width delivery / pickup switch */}
      <div className="px-4 md:hidden">
        <div className="flex h-14 items-center gap-3">
          <BrandLink tagline={false} onLight className="shrink-0 text-[24px]" />
          <div className="min-w-0 flex-1">
            <AddressRow compact />
          </div>
          <Avatar />
        </div>
        <div className="pb-2.5">
          <ModeToggle className="w-full" />
        </div>
      </div>
      {/* tablet / desktop */}
      <div className="container-x hidden h-[76px] items-center gap-5 md:flex">
        <BrandLink onLight className="text-[38px]" />
        <nav className="hidden items-center gap-1 lg:flex" aria-label={t('Asosiy')}>
          <NavLink to="/" end className={navCls}>{t('Asosiy')}</NavLink>
          <NavLink to="/menu" className={navCls}>{t('Menyu')}</NavLink>
          <NavLink to="/promotions" className={navCls}>{t('Aksiyalar')}</NavLink>
        </nav>
        <div className="flex min-w-0 flex-col gap-1">
          <ModeToggle className="w-64" />
          <AddressRow />
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <div className="hidden xl:block">
            <SearchBox />
          </div>
          <ThemeSwitcher />
          {user ? (
            <Avatar />
          ) : (
            <Link to="/login" className="btn-ghost rounded-full px-4 py-2.5">
              <Icon name="user" size={18} /> {t('Kirish')}
            </Link>
          )}
          <Link to="/cart" className={cn('btn-primary relative rounded-full px-4 py-2.5', bump && 'animate-pop')}>
            <Icon name="cart" size={18} />
            <span>{count > 0 ? money(cartEstimate(lines)) : t('Savatcha')}</span>
            {count > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-ink px-1 text-[11px] font-bold text-paper ring-2 ring-card">{count}</span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}

/** Persistent bottom tab bar (phones). Height 64px + iPhone home-indicator safe area. */
function BottomNav() {
  const count = cartCount(useCart((s) => s.lines));
  const lastAddedAt = useCart((s) => s.lastAddedAt);
  const user = useAuth((s) => s.user);
  const [bump, setBump] = useState(false);
  useEffect(() => {
    if (!lastAddedAt) return;
    setBump(true);
    const t = setTimeout(() => setBump(false), 400);
    return () => clearTimeout(t);
  }, [lastAddedAt]);

  const items: { to: string; icon: IconName; label: string; end?: boolean; badge?: number; match?: string[] }[] = [
    { to: '/', icon: 'home', label: t('Asosiy'), end: true },
    { to: '/menu', icon: 'grid', label: t('Menyu'), match: ['/product/'] },
    { to: '/cart', icon: 'cart', label: t('Savatcha'), badge: count },
    { to: user ? '/account/orders' : '/orders', icon: 'receipt', label: t('Buyurtmalar'), match: ['/order/'] },
    { to: user ? '/account' : '/login', icon: 'user', label: t('Profil'), end: true },
  ];
  const { pathname } = useLocation();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-[700] border-t border-line/5 bg-card/95 pb-safe backdrop-blur-xl md:hidden" aria-label={t('Pastki menyu')}>
      <div className="mx-auto flex h-16 max-w-lg items-stretch">
        {items.map((it) => (
          <NavLink
            key={it.label}
            to={it.to}
            end={it.end}
            className={({ isActive }) => {
              const active = isActive || !!it.match?.some((m) => pathname.startsWith(m));
              return cn('relative flex flex-1 flex-col items-center justify-center gap-1 text-[10.5px] font-medium transition active:scale-95', active ? 'text-brand-600' : 'text-ink-3');
            }}
          >
            {({ isActive }) => {
              const active = isActive || !!it.match?.some((m) => pathname.startsWith(m));
              return (
                <>
                  <span className={cn('relative grid h-8 w-12 place-items-center rounded-full transition', active && 'bg-brand-50', !!it.badge && bump && 'animate-pop')}>
                    <Icon name={it.icon} size={22} strokeWidth={active ? 2.2 : 1.7} />
                    {!!it.badge && (
                      <span className="absolute -right-0.5 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-card">
                        {it.badge}
                      </span>
                    )}
                  </span>
                  <span className={active ? 'font-semibold' : ''}>{it.label}</span>
                </>
              );
            }}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

const DAY_LABEL: Record<string, string> = { mon: 'Du', tue: 'Se', wed: 'Ch', thu: 'Pa', fri: 'Ju', sat: 'Sh', sun: 'Ya' };
const dayLabel = (d: string) => t(DAY_LABEL[d]);

/** Consecutive days with the same hours collapse into one row: "Du – Ju  09:00–23:59" */
function groupHours(wh: Record<string, { open: string; close: string; closed: boolean }>) {
  const rows: { from: string; to: string; hours: string }[] = [];
  for (const [d, h] of Object.entries(wh)) {
    const hours = h.closed ? t('Dam olish') : `${h.open}–${h.close}`;
    const last = rows[rows.length - 1];
    if (last && last.hours === hours) last.to = d;
    else rows.push({ from: d, to: d, hours });
  }
  return rows.map((r) => ({ days: r.from === r.to ? dayLabel(r.from) : `${dayLabel(r.from)} – ${dayLabel(r.to)}`, hours: r.hours }));
}

function Footer() {
  const config = useConfig((s) => s.config);
  return (
    <footer className="mt-16 bg-night pb-[calc(6rem+env(safe-area-inset-bottom))] pt-12 text-white/70 md:pb-12">
      <div className="container-x grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-md text-sm leading-relaxed">{config?.restaurant.about}</p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-white">{t('Aloqa')}</h4>
          <ul className="space-y-2 text-sm">
            {config?.restaurant.phone && (
              <li>
                <a href={`tel:${config.restaurant.phone.replace(/\s/g, '')}`} className="hover:text-white">{config.restaurant.phone}</a>
              </li>
            )}
            <li>{config?.restaurant.address}</li>
            <li className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
              <Link to="/menu" className="hover:text-white">{t('Menyu')}</Link>
              <Link to="/promotions" className="hover:text-white">{t('Aksiyalar')}</Link>
              <Link to="/orders" className="hover:text-white">{t('Buyurtmani kuzatish')}</Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-white">{t('Ish vaqti')}</h4>
          <ul className="max-w-xs space-y-1.5 text-sm">
            {config &&
              groupHours(config.working_hours).map((g) => (
                <li key={g.days} className="flex justify-between gap-4">
                  <span>{g.days}</span>
                  <span className="tabular-nums text-white/90">{g.hours}</span>
                </li>
              ))}
          </ul>
        </div>
      </div>
      <div className="container-x mt-10 flex flex-col-reverse items-start gap-4 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} {config?.restaurant.name ?? 'Appetit'}. {t('Barcha huquqlar himoyalangan.')}</span>
        <div className="flex flex-wrap items-center gap-2">
          <LangSwitcher onDark />
          <ThemeSwitcher onDark labels />
        </div>
      </div>
    </footer>
  );
}

function ClosedBanner() {
  const config = useConfig((s) => s.config);
  if (!config || config.is_open) return null;
  return (
    <div className="bg-night text-white">
      <div className="container-x flex items-center gap-2 py-2.5 text-xs sm:text-sm">
        <Icon name="clock" size={16} className="text-brand-500" />
        {config.accepting_orders ? t("Restoran hozir yopiq. Menyuni ko'rishingiz mumkin, buyurtmalar ish vaqtida qabul qilinadi.") : t('Buyurtmalar vaqtincha qabul qilinmayapti.')}
      </div>
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname]);
  // product & checkout pages have their own sticky action bar instead of the tab bar
  const hideBottomNav = pathname.startsWith('/product/') || pathname === '/checkout';

  return (
    <div className="flex min-h-screen flex-col">
      <OfflineBanner />
      <ClosedBanner />
      {/* checkout is a focused full-screen flow with its own top bar */}
      {pathname === '/checkout' ? <div className="pt-safe" /> : <Header />}
      <main className="flex-1">
        <div key={pathname} className="animate-page-in">
          <Outlet />
        </div>
      </main>
      {pathname !== '/checkout' && <Footer />}
      {!hideBottomNav && <BottomNav />}
      <AddressPicker />
      <BranchSheet />
      <InstallPrompt />
    </div>
  );
}
