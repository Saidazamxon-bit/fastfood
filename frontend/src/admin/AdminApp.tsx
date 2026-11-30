import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Icon, { type IconName } from '../components/Icon';
import { Wordmark } from '../components/Brand';
import ThemeSwitcher from '../components/ThemeSwitcher';
import { Field, Spinner } from '../components/ui';
import { api, ApiError } from '../lib/api';
import { cn } from '../lib/format';
import { toast, useAdminAuth, type AdminUser } from '../store';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Orders = lazy(() => import('./pages/Orders'));
const Products = lazy(() => import('./pages/Products'));
const Categories = lazy(() => import('./pages/Categories'));
const Marketing = lazy(() => import('./pages/Marketing'));
const Customers = lazy(() => import('./pages/Customers'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const BranchesPage = lazy(() => import('./pages/Branches'));

function AdminLogin() {
  const setSession = useAdminAuth((s) => s.setSession);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api.post<{ token: string; admin: AdminUser }>('/admin/auth/login', { email, password });
      setSession(r.token, r.admin);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-night p-4">
      <form onSubmit={submit} className="w-full max-w-sm overflow-hidden rounded-4xl bg-card p-8 shadow-lift">
        <div className="-mx-8 -mt-8 mb-6 bg-night py-7 text-center"><Wordmark tagline className="text-[48px]" /></div>
        <h1 className="text-2xl font-bold">Admin panel</h1>
        <p className="mt-1 text-sm text-ink-3">Appetit boshqaruv tizimi</p>
        <div className="mt-6 space-y-4">
          <Field label="Email">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus />
          </Field>
          <Field label="Parol">
            <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </Field>
          {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700" role="alert">{error}</p>}
          <button className="btn-primary w-full" disabled={busy || !email || !password}>{busy && <Spinner />} Kirish</button>
        </div>
      </form>
    </div>
  );
}

const NAV: { to: string; label: string; icon: IconName; roles?: AdminUser['role'][]; end?: boolean }[] = [
  { to: '/admin', label: 'Dashboard', icon: 'chart', end: true },
  { to: '/admin/orders', label: 'Buyurtmalar', icon: 'receipt' },
  { to: '/admin/products', label: 'Mahsulotlar', icon: 'box', roles: ['owner', 'manager'] },
  { to: '/admin/categories', label: 'Kategoriyalar', icon: 'layers', roles: ['owner', 'manager'] },
  { to: '/admin/marketing', label: 'Aksiya va promo', icon: 'tag', roles: ['owner', 'manager'] },
  { to: '/admin/customers', label: 'Mijozlar', icon: 'users', roles: ['owner', 'manager'] },
  { to: '/admin/branches', label: 'Filiallar', icon: 'store', roles: ['owner', 'manager'] },
  { to: '/admin/settings', label: 'Sozlamalar', icon: 'settings', roles: ['owner', 'manager'] },
];

/** Polls for new orders and notifies the operator (sound + toast + tab title) */
function useNewOrderAlerts() {
  const lastId = useRef<number | null>(null);
  const [newCount, setNewCount] = useState(0);
  const navigate = useNavigate();
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const r = await api.get<{ latest_id: number; new_count: number }>(`/admin/orders/poll?since_id=${lastId.current ?? 0}`);
        if (stop) return;
        if (lastId.current !== null && r.latest_id > lastId.current) {
          toast('Yangi buyurtma keldi!', 'success', { label: "Ko'rish", onClick: () => navigate('/admin/orders?status=new') });
          try {
            const ctx = new AudioContext();
            const o = ctx.createOscillator();
            const g = ctx.createGain();
            o.connect(g);
            g.connect(ctx.destination);
            o.frequency.value = 880;
            g.gain.setValueAtTime(0.15, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
            o.start();
            o.stop(ctx.currentTime + 0.6);
          } catch {
            /* audio blocked */
          }
        }
        lastId.current = r.latest_id;
        setNewCount(r.new_count);
        document.title = r.new_count ? `(${r.new_count}) Admin — Appetit` : 'Admin — Appetit';
      } catch {
        /* ignore */
      }
    };
    tick();
    const id = setInterval(tick, 20000);
    return () => {
      stop = true;
      clearInterval(id);
      document.title = 'Appetit';
    };
  }, [navigate]);
  return newCount;
}

function Shell() {
  const { admin, logout } = useAdminAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const newCount = useNewOrderAlerts();
  useEffect(() => setMenuOpen(false), [location.pathname]);
  if (!admin) return null;
  const nav = NAV.filter((n) => !n.roles || n.roles.includes(admin.role));
  const can = (roles?: AdminUser['role'][]) => !roles || roles.includes(admin.role);

  const sidebar = (
    <nav className="flex h-full flex-col gap-1 p-4" aria-label="Admin">
      <div className="mb-6 flex items-center gap-2.5 px-2">
        <div>
          <Wordmark className="text-[30px]" />
          <div className="text-[11px] text-white/50">Boshqaruv paneli</div>
        </div>
      </div>
      {nav.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition', isActive ? 'bg-white text-night' : 'text-white/70 hover:bg-white/10 hover:text-white')}>
          <Icon name={n.icon} size={18} />
          <span className="flex-1">{n.label}</span>
          {n.to === '/admin/orders' && newCount > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">{newCount}</span>}
        </NavLink>
      ))}
      <div className="mt-auto space-y-1 border-t border-white/10 pt-4">
        <div className="px-1 pb-2"><ThemeSwitcher onDark labels /></div>
        <a href={import.meta.env.BASE_URL} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white">
          <Icon name="eye" size={18} /> Saytni ko'rish
        </a>
        <div className="px-3 py-2 text-xs text-white/50">
          {admin.name} · {admin.role === 'owner' ? 'Egasi' : admin.role === 'manager' ? 'Menejer' : 'Operator'}
        </div>
        <button
          onClick={() => {
            api.post('/admin/auth/logout').catch(() => {});
            logout();
          }}
          className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"
        >
          <Icon name="logout" size={18} /> Chiqish
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-surface">
      <aside className="fixed inset-y-0 left-0 hidden w-64 bg-night lg:block">{sidebar}</aside>
      {menuOpen && (
        <div className="fixed inset-0 z-[900] lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-night animate-fade-up">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-[700] flex h-14 items-center gap-3 border-b border-line/5 bg-card/90 px-4 backdrop-blur lg:hidden">
          <button onClick={() => setMenuOpen(true)} className="btn-icon bg-surface" aria-label="Menyu"><Icon name="menu" size={20} /></button>
          <span className="font-semibold">Admin panel</span>
          {newCount > 0 && <span className="ml-auto rounded-full bg-brand-600 px-2.5 py-1 text-xs font-bold text-white">{newCount} yangi</span>}
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <Suspense fallback={<div className="grid h-64 place-items-center"><Spinner className="h-6 w-6 text-ink-3" /></div>}>
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              {can(['owner', 'manager']) && (
                <>
                  <Route path="products" element={<Products />} />
                  <Route path="categories" element={<Categories />} />
                  <Route path="marketing" element={<Marketing />} />
                  <Route path="customers" element={<Customers />} />
                  <Route path="branches" element={<BranchesPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </>
              )}
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default function AdminApp() {
  const token = useAdminAuth((s) => s.token);
  const setSession = useAdminAuth((s) => s.setSession);
  // verify token & refresh role on load
  useEffect(() => {
    if (!token) return;
    api.get<AdminUser>('/admin/auth/me').then((a) => setSession(token, a)).catch(() => {});
  }, [token, setSession]);

  return (
    <Routes>
      <Route path="login" element={token ? <Navigate to="/admin" replace /> : <AdminLogin />} />
      <Route path="*" element={token ? <Shell /> : <Navigate to="/admin/login" replace />} />
    </Routes>
  );
}
