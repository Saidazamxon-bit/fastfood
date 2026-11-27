import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn, money } from '../lib/format';
import { cartCount, cartEstimate, useAddress, useAuth, useCart, useConfig } from '../store';
import AddressPicker from './AddressPicker';
import Icon, { type IconName } from './Icon';
import { InstallPrompt, OfflineBanner } from '../pwa/Pwa';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="FastFood — bosh sahifa">
      <img src="/icons/logo.svg" alt="" width={36} height={36} className="h-9 w-9" />
      <span className={cn('text-lg font-bold tracking-tight', light ? 'text-white' : 'text-ink')}>
        Fast<span className="text-brand-600">Food</span>
      </span>
    </Link>
  );
}

function AddressChip({ compact = false }: { compact?: boolean }) {
  const { current, openPicker } = useAddress();
  return (
    <button
      onClick={openPicker}
      className={cn(
        'flex min-w-0 items-center gap-2 rounded-full text-left transition',
        compact ? 'bg-brand-600 px-3.5 py-2 text-white shadow-brand' : 'bg-surface px-4 py-2.5 hover:bg-surface-2'
      )}
    >
      <Icon name="pin" size={16} className={compact ? '' : 'text-brand-600'} />
      <span className="min-w-0">
        {!compact && <span className="block text-[10px] font-medium uppercase tracking-wide text-ink-4">Yetkazib berish</span>}
        <span className={cn('block truncate font-medium', compact ? 'max-w-[11rem] text-xs' : 'max-w-[15rem] text-sm')}>
          {current?.address || 'Manzilni tanlang'}
        </span>
      </span>
      {!compact && <Icon name="down" size={16} className="text-ink-3" />}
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
    <form onSubmit={submit} className="relative w-full max-w-xs" role="search">
      <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Taom qidirish..." className="input rounded-full py-2.5 pl-11" aria-label="Taom qidirish" />
    </form>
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
    const onScroll = () => setScrolled(window.scrollY > 8);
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
    cn('whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition', isActive ? 'bg-ink text-white' : 'text-ink-2 hover:bg-surface');

  return (
    <header className={cn('sticky top-0 z-[700] bg-white/90 backdrop-blur-xl pt-safe transition-shadow', scrolled && 'shadow-[0_1px_0_rgba(0,0,0,.06)]')}>
      {/* mobile */}
      <div className="container-x flex h-16 items-center justify-between gap-3 md:hidden">
        <Link to="/" aria-label="Bosh sahifa">
          <img src="/icons/logo.svg" alt="FastFood" className="h-9 w-9" />
        </Link>
        <AddressChip compact />
        <Link to={user ? '/account' : '/login'} className="btn-icon bg-surface" aria-label="Profil">
          {user ? <span className="text-sm font-semibold">{user.name.charAt(0).toUpperCase()}</span> : <Icon name="user" size={20} />}
        </Link>
      </div>
      {/* desktop */}
      <div className="container-x hidden h-20 items-center gap-6 md:flex">
        <Logo />
        <nav className="flex items-center gap-1" aria-label="Asosiy">
          <NavLink to="/" end className={navCls}>Bosh sahifa</NavLink>
          <NavLink to="/menu" className={navCls}>Menyu</NavLink>
          <NavLink to="/promotions" className={navCls}>Aksiyalar</NavLink>
        </nav>
        <AddressChip />
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden lg:block">
            <SearchBox />
          </div>
          <Link to={user ? '/account' : '/login'} className="btn-ghost rounded-full px-4 py-2.5">
            <Icon name="user" size={18} />
            <span className="max-w-[8rem] truncate">{user ? user.name.split(' ')[0] : 'Kirish'}</span>
          </Link>
          <Link to="/cart" className={cn('btn-dark relative rounded-full px-4 py-2.5', bump && 'animate-pop')}>
            <Icon name="cart" size={18} />
            <span>{count > 0 ? money(cartEstimate(lines)) : 'Savatcha'}</span>
            {count > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white ring-2 ring-white">
                {count}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  const count = cartCount(useCart((s) => s.lines));
  const user = useAuth((s) => s.user);
  const items: { to: string; icon: IconName; label: string; end?: boolean; badge?: number }[] = [
    { to: '/', icon: 'home', label: 'Asosiy', end: true },
    { to: '/menu', icon: 'grid', label: 'Menyu' },
    { to: '/cart', icon: 'cart', label: 'Savatcha', badge: count },
    { to: user ? '/account/orders' : '/orders', icon: 'receipt', label: 'Buyurtmalar' },
    { to: user ? '/account' : '/login', icon: 'user', label: 'Profil', end: true },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-[700] px-3 pb-safe md:hidden" aria-label="Pastki menyu">
      <div className="mx-auto mb-2 flex max-w-md items-center justify-between rounded-[28px] bg-white/95 px-2 py-1.5 shadow-lift ring-1 ring-black/5 backdrop-blur-xl">
        {items.map((it) => (
          <NavLink
            key={it.label}
            to={it.to}
            end={it.end}
            className={({ isActive }) =>
              cn('relative flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-medium transition', isActive ? 'text-brand-600' : 'text-ink-3')
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute -top-1.5 h-1 w-6 rounded-full bg-brand-600" />}
                <Icon name={it.icon} size={22} strokeWidth={isActive ? 2.2 : 1.8} />
                <span>{it.label}</span>
                {!!it.badge && (
                  <span className="absolute right-[calc(50%-20px)] top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                    {it.badge}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

const DAY_LABEL: Record<string, string> = { mon: 'Du', tue: 'Se', wed: 'Ch', thu: 'Pa', fri: 'Ju', sat: 'Sh', sun: 'Ya' };

function Footer() {
  const config = useConfig((s) => s.config);
  return (
    <footer className="mt-16 bg-ink pb-28 pt-12 text-white/70 md:pb-12">
      <div className="container-x grid gap-10 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-md text-sm leading-relaxed">{config?.restaurant.about}</p>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-white">Aloqa</h4>
          <ul className="space-y-2 text-sm">
            {config?.restaurant.phone && (
              <li>
                <a href={`tel:${config.restaurant.phone.replace(/\s/g, '')}`} className="hover:text-white">{config.restaurant.phone}</a>
              </li>
            )}
            <li>{config?.restaurant.address}</li>
            <li className="flex gap-3 pt-1">
              <Link to="/menu" className="hover:text-white">Menyu</Link>
              <Link to="/promotions" className="hover:text-white">Aksiyalar</Link>
              <Link to="/orders" className="hover:text-white">Buyurtmani kuzatish</Link>
            </li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-sm font-semibold text-white">Ish vaqti</h4>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {config &&
              Object.entries(config.working_hours).map(([d, h]) => (
                <li key={d} className="flex justify-between gap-2">
                  <span>{DAY_LABEL[d]}</span>
                  <span className="tabular-nums text-white/90">{h.closed ? 'Dam olish' : `${h.open}–${h.close}`}</span>
                </li>
              ))}
          </ul>
        </div>
      </div>
      <div className="container-x mt-10 border-t border-white/10 pt-6 text-xs text-white/40">© {new Date().getFullYear()} {config?.restaurant.name ?? 'FastFood'}. Barcha huquqlar himoyalangan.</div>
    </footer>
  );
}

function ClosedBanner() {
  const config = useConfig((s) => s.config);
  if (!config || config.is_open) return null;
  return (
    <div className="bg-ink text-white">
      <div className="container-x flex items-center gap-2 py-2.5 text-xs sm:text-sm">
        <Icon name="clock" size={16} className="text-flame-400" />
        {config.accepting_orders ? 'Restoran hozir yopiq. Menyuni ko\'rishingiz mumkin, buyurtmalar ish vaqtida qabul qilinadi.' : 'Buyurtmalar vaqtincha qabul qilinmayapti.'}
      </div>
    </div>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  const hideBottomNav = pathname.startsWith('/product/') || pathname === '/checkout';

  return (
    <div className="flex min-h-screen flex-col">
      <OfflineBanner />
      <ClosedBanner />
      <Header />
      <main className={cn('flex-1', hideBottomNav ? 'pb-28 md:pb-0' : 'pb-24 md:pb-0')}>
        <div key={pathname} className="animate-fade-up">
          <Outlet />
        </div>
      </main>
      <Footer />
      {!hideBottomNav && <BottomNav />}
      <AddressPicker />
      <InstallPrompt />
    </div>
  );
}
