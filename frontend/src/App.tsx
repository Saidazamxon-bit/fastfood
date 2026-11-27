import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { EmptyState, Spinner, Toaster } from './components/ui';
import Home from './pages/Home';
import Menu from './pages/Menu';
import Product from './pages/Product';
import Cart from './pages/Cart';
import { UpdatePrompt } from './pwa/Pwa';
import { useAuth, useConfig } from './store';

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
  return <EmptyState icon="search" title="Sahifa topilmadi" text="Havola eskirgan yoki noto'g'ri kiritilgan." action={<Link to="/" className="btn-dark">Bosh sahifaga</Link>} />;
}

export default function App() {
  const loadConfig = useConfig((s) => s.load);
  const refreshUser = useAuth((s) => s.refresh);

  useEffect(() => {
    loadConfig();
    refreshUser();
    const id = setInterval(loadConfig, 5 * 60 * 1000); // keep "open/closed" state fresh
    return () => clearInterval(id);
  }, [loadConfig, refreshUser]);

  return (
    <BrowserRouter>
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
      <Toaster />
      <UpdatePrompt />
    </BrowserRouter>
  );
}
