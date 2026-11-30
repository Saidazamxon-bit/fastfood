import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { ProductGrid } from '../components/ProductCard';
import { EmptyState, ErrorState, FoodImage, Skeleton } from '../components/ui';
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
    <div className="container-x pt-4 sm:pt-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-tight sm:text-3xl">{activeCat ? activeCat.name : 'Menyu'}</h1>
          <p className="mt-0.5 text-[13px] text-ink-3 sm:text-sm">Hammasi buyurtmadan keyin tayyorlanadi</p>
        </div>
      </div>

      <div className="mt-4 flex gap-2">
        <div className="relative flex-1">
          <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" />
          <input
            value={q}
            onChange={(e) => update('q', e.target.value)}
            placeholder="Burger, lavash, cheesesteak..."
            className="input h-12 rounded-2xl bg-card pl-11 pr-10 shadow-card"
            aria-label="Menyudan qidirish"
            enterKeyHint="search"
          />
          {q && (
            <button onClick={() => update('q', '')} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-surface" aria-label="Tozalash">
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
        <label className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-card shadow-card sm:w-52" title="Saralash">
          <Icon name="filter" size={18} className="pointer-events-none text-ink-2 sm:hidden" />
          <select
            value={sort}
            onChange={(e) => update('sort', e.target.value)}
            className="absolute inset-0 h-full w-12 cursor-pointer appearance-none bg-transparent opacity-0 sm:static sm:w-full sm:rounded-2xl sm:px-4 sm:text-sm sm:opacity-100 sm:focus:outline-none"
            aria-label="Saralash"
          >
            {SORTS.map((s) => (
              <option key={s.v} value={s.v}>{s.label}</option>
            ))}
          </select>
          {sort && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-600 sm:hidden" />}
        </label>
      </div>

      <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-[600] -mx-4 mt-3 bg-surface/90 px-4 py-2.5 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-[76px] lg:mx-0 lg:px-0">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <button
            onClick={() => update('category', '')}
            className={cn('chip h-11 pl-1.5 pr-4', !category ? 'bg-ink text-paper' : 'bg-card text-ink-2 shadow-card hover:bg-surface-2')}
          >
            <span className={cn('grid h-8 w-8 place-items-center rounded-full', !category ? 'bg-paper/15' : 'bg-surface')}>
              <Icon name="grid" size={16} />
            </span>
            Barchasi
          </button>
          {!cats.data
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-11 w-32 shrink-0 rounded-full" />)
            : cats.data.map((c) => (
                <button
                  key={c.id}
                  onClick={() => update('category', c.slug)}
                  className={cn('chip h-11 pl-1.5 pr-4', category === c.slug ? 'bg-brand-600 text-white shadow-brand' : 'bg-card text-ink-2 shadow-card hover:bg-surface-2')}
                >
                  <FoodImage src={c.cover ?? null} alt="" width={96} category={c.slug} className="h-8 w-8 shrink-0 rounded-full [&_span]:text-base" />
                  {c.name}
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
          <div className="space-y-9">
            {grouped.map(({ c, items }) => (
              <section key={c.id} id={c.slug}>
                <div className="mb-3.5 flex items-baseline justify-between">
                  <h2 className="text-[21px] font-bold tracking-tight sm:text-2xl">{c.name}</h2>
                  <button onClick={() => update('category', c.slug)} className="text-sm font-semibold text-brand-600">{items.length} ta</button>
                </div>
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
