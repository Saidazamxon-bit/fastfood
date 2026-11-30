import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { EmptyState, Spinner, Toaster } from './components/ui';
import Home from './pages/Home';
import Menu from './pages/Menu';
import Product from './pages/Product';
import Cart from './pages/Cart';
import { UpdatePrompt } from './pwa/Pwa';
import { useAuth, useConfig } from './store';
import { usePrefs } from './lib/prefs';
import { t } from './lib/i18n';
import Splash, { shouldShowSplash } from './onboarding/Splash';
const Onboarding = lazy(() => import('./onboarding/Onboarding'));

// Secondary routes are split into separate chunks
const Checkout = lazy(() => import('./pages/Checkout'));
const OrderTrack = lazy(() => import('./pages/OrderTrack'));
const Promotions = lazy(() => import('./pages/Promotions'));
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login })));
const Register = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Register })));
const OrdersLookup = lazy(() => import('./pages/Auth').then((m) => ({ default: m.OrdersLookup })));
const AccountLayout = lazy(() => import('./pages/account/Account'));
const Profile = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.Profile })));
const OrdersHistory = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.OrdersHistory })));
const Favorites = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.Favorites })));
const Bonuses = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.Bonuses })));
const Addresses = lazy(() => import('./pages/account/Account').then((m) => ({ default: m.Addresses })));
// Admin panel: completely separate bundle & layout
const AdminApp = lazy(() => import('./admin/AdminApp'));

function PageFallback() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-ink-3">
      <Spinner className="h-6 w-6" />
    </div>
  );
}

function NotFound() {
  return <EmptyState icon="search" title={t('Sahifa topilmadi')} text={t("Havola eskirgan yoki noto'g'ri kiritilgan.")} action={<Link to="/" className="btn-dark">{t('Bosh sahifaga')}</Link>} />;
}

/** First launch: language → country → city → address. Not shown for admin or deep links to an order. */
function needsOnboarding(onboarded: boolean) {
  if (onboarded) return false;
  const p = window.location.pathname;
  return !(p.startsWith('/admin') || p.startsWith('/order/'));
}

export default function App() {
  const loadConfig = useConfig((s) => s.load);
  const refreshUser = useAuth((s) => s.refresh);
  const lang = usePrefs((s) => s.lang);
  const onboarded = usePrefs((s) => s.onboarded);
  const [splash, setSplash] = useState(shouldShowSplash);
  const endSplash = useCallback(() => setSplash(false), []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    loadConfig();
    refreshUser();
    const id = setInterval(loadConfig, 5 * 60 * 1000); // keep "open/closed" state fresh
    return () => clearInterval(id);
  }, [loadConfig, refreshUser]);

  // key={lang}: the whole UI re-renders in the new language at once
  return (
    <BrowserRouter key={lang} basename={import.meta.env.BASE_URL.replace(/\/$/, '') || undefined}>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/admin/*" element={<AdminApp />} />
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="menu" element={<Menu />} />
            <Route path="promotions" element={<Promotions />} />
            <Route path="product/:slug" element={<Product />} />
            <Route path="cart" element={<Cart />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="order/:code" element={<OrderTrack />} />
            <Route path="orders" element={<OrdersLookup />} />
            <Route path="login" element={<Login />} />
            <Route path="register" element={<Register />} />
            <Route path="account" element={<AccountLayout />}>
              <Route index element={<Profile />} />
              <Route path="orders" element={<OrdersHistory />} />
              <Route path="favorites" element={<Favorites />} />
              <Route path="bonuses" element={<Bonuses />} />
              <Route path="addresses" element={<Addresses />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
      {needsOnboarding(onboarded) && !splash && (
        <Suspense fallback={null}>
          <Onboarding />
        </Suspense>
      )}
      {splash && <Splash onDone={endSplash} />}
      <Toaster />
      <UpdatePrompt />
    </BrowserRouter>
  );
}
