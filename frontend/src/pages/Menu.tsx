import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ProductGrid } from '../components/ProductCard';
import { EmptyState, ErrorState, Skeleton } from '../components/ui';
import { cn } from '../lib/format';
import type { Category, ProductListItem } from '../lib/types';
import { useFetch } from '../lib/useFetch';

const SORTS = [
  { v: '', label: 'Tavsiya etilgan' },
  { v: 'bestsellers', label: 'Ommabop' },
  { v: 'rating', label: 'Reyting' },
  { v: 'price_asc', label: 'Arzonroq' },
  { v: 'price_desc', label: 'Qimmatroq' },
];

export default function Menu() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const q = params.get('q') || '';
  const sort = params.get('sort') || '';

  const cats = useFetch<Category[]>('/categories');
  const prods = useFetch<ProductListItem[]>(`/products${sort ? `?sort=${sort}` : ''}`);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const filtered = useMemo(() => {
    if (!prods.data) return null;
    const needle = q.trim().toLowerCase();
    return prods.data.filter(
      (p) => (!category || p.category_slug === category) && (!needle || p.name.toLowerCase().includes(needle) || (p.short_description ?? '').toLowerCase().includes(needle))
    );
  }, [prods.data, category, q]);

  const grouped = useMemo(() => {
    if (!filtered || !cats.data || category || q || sort) return null;
    return cats.data
      .map((c) => ({ c, items: filtered.filter((p) => p.category_id === c.id) }))
      .filter((g) => g.items.length);
  }, [filtered, cats.data, category, q, sort]);

  const activeCat = cats.data?.find((c) => c.slug === category);

  return (
    <div className="container-x pt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{activeCat ? activeCat.name : 'Menyu'}</h1>
          <p className="mt-1 text-sm text-ink-3">Hammasi buyurtmadan keyin tayyorlanadi</p>
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1 sm:w-72">
            <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-3" />
            <input value={q} onChange={(e) => update('q', e.target.value)} placeholder="Qidirish" className="input bg-white pl-11 shadow-card" aria-label="Menyudan qidirish" />
            {q && (
              <button onClick={() => update('q', '')} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3" aria-label="Tozalash">
                <Icon name="x" size={16} />
              </button>
            )}
          </div>
          <select value={sort} onChange={(e) => update('sort', e.target.value)} className="input w-auto bg-white pr-8 shadow-card" aria-label="Saralash">
            {SORTS.map((s) => (
              <option key={s.v} value={s.v}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="sticky top-16 z-[600] -mx-4 mt-5 bg-surface/90 px-4 py-3 backdrop-blur-xl md:top-20">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <button onClick={() => update('category', '')} className={cn('chip', !category ? 'bg-ink text-white' : 'bg-white text-ink-2 shadow-card hover:bg-surface-2')}>
            Barchasi
          </button>
          {!cats.data
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 w-28 shrink-0 rounded-full" />)
            : cats.data.map((c) => (
                <button
                  key={c.id}
                  onClick={() => update('category', c.slug)}
                  className={cn('chip', category === c.slug ? 'bg-brand-600 text-white shadow-brand' : 'bg-white text-ink-2 shadow-card hover:bg-surface-2')}
                >
                  <span className="text-base leading-none">{c.icon}</span> {c.name}
                </button>
              ))}
        </div>
      </div>

      <div className="mt-4">
        {prods.error && !prods.data ? (
          <ErrorState message={prods.error.message} onRetry={prods.reload} />
        ) : filtered && filtered.length === 0 ? (
          <EmptyState icon="search" title="Hech narsa topilmadi" text="Boshqa so'z bilan qidirib ko'ring yoki kategoriyani o'zgartiring." action={<button className="btn-dark" onClick={() => setParams({})}>Filtrni tozalash</button>} />
        ) : grouped ? (
          <div className="space-y-10">
            {grouped.map(({ c, items }) => (
              <section key={c.id} id={c.slug}>
                <h2 className="section-title mb-4 flex items-center gap-2">
                  <span>{c.icon}</span> {c.name}
                </h2>
                <ProductGrid products={items} />
              </section>
            ))}
          </div>
        ) : (
          <ProductGrid products={filtered} loading={prods.loading} />
        )}
      </div>
    </div>
  );
}
