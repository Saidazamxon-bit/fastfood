import { useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn, money } from '../lib/format';
import { cartCount, cartEstimate, useAddress, useAuth, useCart, useConfig } from '../store';
import AddressPicker from './AddressPicker';
import Icon, { type IconName } from './Icon';
import { BrandLink } from './Brand';
import ThemeSwitcher from './ThemeSwitcher';
import { InstallPrompt, OfflineBanner } from '../pwa/Pwa';

export function Logo({ light = true }: { light?: boolean }) {
  return <BrandLink className={cn('text-[40px]', !light && '[&_.text-white]:text-ink')} />;
}

function AddressChip({ compact = false }: { compact?: boolean }) {
  const { current, openPicker } = useAddress();
  return (
    <button
      onClick={openPicker}
      className={cn(
        'flex min-w-0 items-center gap-2 rounded-full text-left transition',
        compact ? 'bg-brand-600 px-3.5 py-2 text-white shadow-brand' : 'bg-white/10 px-4 py-2.5 text-white ring-1 ring-white/10 hover:bg-white/15'
      )}
    >
      <Icon name="pin" size={16} className={compact ? '' : 'text-brand-600'} />
      <span className="min-w-0">
        {!compact && <span className="block text-[10px] font-medium uppercase tracking-wide text-white/50">Yetkazib berish</span>}
        <span className={cn('block truncate font-medium', compact ? 'max-w-[11rem] text-xs' : 'max-w-[15rem] text-sm')}>
          {current?.address || 'Manzilni tanlang'}
        </span>
      </span>
      {!compact && <Icon name="down" size={16} className="text-white/60" />}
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
      <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Taom qidirish..." className="input rounded-full bg-white/10 py-2.5 pl-11 text-white placeholder:text-white/40 focus:bg-white/15 focus:ring-white/40" aria-label="Taom qidirish" />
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
    cn('whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition', isActive ? 'bg-white text-night' : 'text-white/75 hover:bg-white/10 hover:text-white');

  return (
    <header className={cn('sticky top-0 z-[700] bg-night/95 text-white backdrop-blur-xl pt-safe transition-shadow', scrolled && 'shadow-[0_8px_24px_-12px_rgba(0,0,0,.5)]')}>
      {/* mobile */}
      <div className="container-x flex h-16 items-center justify-between gap-3 md:hidden">
        <BrandLink tagline={false} className="text-[28px]" />
        <AddressChip compact />
        <Link to={user ? '/account' : '/login'} className="btn-icon bg-white/10 text-white" aria-label="Profil">
          {user ? <span className="text-sm font-semibold">{user.name.charAt(0).toUpperCase()}</span> : <Icon name="user" size={20} />}
        </Link>
      </div>
      {/* desktop */}
      <div className="container-x hidden h-[84px] items-center gap-6 md:flex">
        <Logo />
        <nav className="flex items-center gap-1" aria-label="Asosiy">
          <NavLink to="/" end className={navCls}>Bosh sahifa</NavLink>
          <NavLink to="/menu" className={navCls}>Menyu</NavLink>
          <NavLink to="/promotions" className={navCls}>Aksiyalar</NavLink>
        </nav>
        <AddressChip />
        <div className="ml-auto flex items-center gap-3">
          <div className="hidden xl:block">
            <SearchBox />
          </div>
          <ThemeSwitcher onDark />
          <Link to={user ? '/account' : '/login'} className="btn rounded-full bg-white/10 px-4 py-2.5 text-white ring-1 ring-white/10 hover:bg-white/15">
            <Icon name="user" size={18} />
            <span className="max-w-[8rem] truncate">{user ? user.name.split(' ')[0] : 'Kirish'}</span>
          </Link>
          <Link to="/cart" className={cn('btn-primary relative rounded-full px-4 py-2.5 shadow-none', bump && 'animate-pop')}>
            <Icon name="cart" size={18} />
            <span>{count > 0 ? money(cartEstimate(lines)) : 'Savatcha'}</span>
            {count > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-full bg-white px-1 text-[11px] font-bold text-brand-700 ring-2 ring-night">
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
      <div className="mx-auto mb-2 flex max-w-md items-center justify-between rounded-[28px] bg-card/95 px-2 py-1.5 shadow-lift ring-1 ring-line/5 backdrop-blur-xl">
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
                  <span className="absolute right-[calc(50%-20px)] top-0 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-card">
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
    <footer className="mt-16 bg-night pb-28 pt-12 text-white/70 md:pb-12">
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
      <div className="container-x mt-10 flex flex-col-reverse items-start gap-4 border-t border-white/10 pt-6 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
        <span>© {new Date().getFullYear()} {config?.restaurant.name ?? 'Appetit'}. Barcha huquqlar himoyalangan.</span>
        <ThemeSwitcher onDark labels />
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
