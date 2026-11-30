import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CatalogSections, ProductRow, ProductRowSkeleton } from '../components/Catalog';
import Icon from '../components/Icon';
import { EmptyState, ErrorState } from '../components/ui';
import { t } from '../lib/i18n';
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

  const results = useMemo(() => {
    if (!prods.data) return null;
    const needle = q.trim().toLowerCase();
    if (!needle) return prods.data;
    return prods.data.filter((p) => p.name.toLowerCase().includes(needle) || (p.short_description ?? '').toLowerCase().includes(needle));
  }, [prods.data, q]);

  // deep link: /menu?category=pizza scrolls to that section
  useEffect(() => {
    if (!category || !prods.data || !cats.data || q || sort) return;
    const id = setTimeout(() => document.getElementById(`cat-${category}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    return () => clearTimeout(id);
  }, [category, prods.data, cats.data, q, sort]);

  const flat = !!q.trim() || !!sort;

  return (
    <div className="container-x pt-4 sm:pt-6">
      <h1 className="text-[26px] font-bold tracking-tight sm:text-3xl">{t('Menyu')}</h1>

      <div className="mt-3 flex gap-2">
        <div className="relative flex-1">
          <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" />
          <input
            value={q}
            onChange={(e) => update('q', e.target.value)}
            placeholder={t('Taom qidirish')}
            className="input h-12 rounded-2xl bg-card pl-11 pr-10 ring-1 ring-line/5"
            aria-label={t('Taom qidirish')}
            enterKeyHint="search"
          />
          {q && (
            <button onClick={() => update('q', '')} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-surface" aria-label={t('Tozalash')}>
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
        <label className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-card ring-1 ring-line/5 sm:w-52" title={t('Saralash')}>
          <Icon name="filter" size={18} className="pointer-events-none text-ink-2 sm:hidden" />
          <select
            value={sort}
            onChange={(e) => update('sort', e.target.value)}
            className="absolute inset-0 h-full w-12 cursor-pointer appearance-none bg-transparent opacity-0 sm:static sm:w-full sm:rounded-2xl sm:px-4 sm:text-sm sm:opacity-100 sm:focus:outline-none"
            aria-label={t('Saralash')}
          >
            {SORTS.map((s) => (
              <option key={s.v} value={s.v}>{t(s.label)}</option>
            ))}
          </select>
          {sort && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-600 sm:hidden" />}
        </label>
      </div>

      <div className="mt-2">
        {prods.error && !prods.data ? (
          <ErrorState message={t(prods.error.message)} onRetry={prods.reload} />
        ) : flat ? (
          results && results.length === 0 ? (
            <EmptyState
              icon="search"
              title={t('Hech narsa topilmadi')}
              text={t("Boshqa so'z bilan qidirib ko'ring yoki kategoriyani o'zgartiring.")}
              action={<button className="btn-dark" onClick={() => setParams({})}>{t('Filtrni tozalash')}</button>}
            />
          ) : (
            <div className="pt-2 lg:grid lg:grid-cols-2 lg:gap-x-10">
              {!results ? Array.from({ length: 6 }, (_, i) => <ProductRowSkeleton key={i} />) : results.map((p) => <ProductRow key={p.id} p={p} />)}
            </div>
          )
        ) : (
          <CatalogSections categories={cats.data} products={prods.data} />
        )}
      </div>
    </div>
  );
}
