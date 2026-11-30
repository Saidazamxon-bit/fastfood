import { ProductGrid } from '../components/ProductCard';
import { ErrorState, Skeleton } from '../components/ui';
import Icon from '../components/Icon';
import { money } from '../lib/format';
import type { HomeData } from '../lib/types';
import { useFetch } from '../lib/useFetch';
import { useConfig } from '../store';
import { BannerCard } from './Home';

export default function Promotions() {
  const { data, error, loading, reload } = useFetch<HomeData>('/home');
  const config = useConfig((s) => s.config);

  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  return (
    <div className="container-x pt-6">
      <h1 className="text-3xl font-bold tracking-tight">Aksiyalar va takliflar</h1>
      <p className="mt-1 text-sm text-ink-3">Promo-kodlarni savatchada kiriting — chegirma server tomonidan avtomatik hisoblanadi.</p>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {!data
          ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[248px] rounded-[28px]" />)
          : data.banners.map((b) => (
              <div key={b.id} className="h-[248px]">
                <BannerCard b={b} />
              </div>
            ))}
      </div>

      {config && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="card flex items-center gap-4 p-5">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name="gift" size={22} /></div>
            <div>
              <div className="font-semibold">{config.bonus.percent}% keshbek</div>
              <div className="text-sm text-ink-3">Ro'yxatdan o'tgan mijozlarga har bir yetkazilgan buyurtmadan</div>
            </div>
          </div>
          {config.delivery.free_from > 0 && (
            <div className="card flex items-center gap-4 p-5">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-ink text-paper"><Icon name="truck" size={22} /></div>
              <div>
                <div className="font-semibold">Bepul yetkazib berish</div>
                <div className="text-sm text-ink-3">{money(config.delivery.free_from)} dan ortiq buyurtmalarga</div>
              </div>
            </div>
          )}
        </div>
      )}

      <h2 className="section-title mb-4 mt-12">Chegirmadagi taomlar</h2>
      <ProductGrid products={data?.deals} loading={loading} count={4} />
    </div>
  );
}
