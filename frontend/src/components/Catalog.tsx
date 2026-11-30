import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { catName, t } from '../lib/i18n';
import { cn, money } from '../lib/format';
import type { Category, ProductListItem } from '../lib/types';
import { AddButton, discountPct } from './ProductCard';
import { FoodImage, Skeleton } from './ui';

/** List row: large photo left, name / description / prices right, thin divider between rows */
export function ProductRow({ p }: { p: ProductListItem }) {
  const d = discountPct(p);
  return (
    <Link
      to={`/product/${p.slug}`}
      className={cn('group flex gap-4 border-b border-line/[.07] py-4 transition last:border-0 active:bg-surface/60', !p.is_available && 'opacity-60')}
    >
      <div className="relative shrink-0">
        <FoodImage
          src={p.image}
          alt={p.name}
          width={360}
          category={p.category_slug}
          className="h-[118px] w-[118px] rounded-[20px] sm:h-[136px] sm:w-[136px] [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105"
        />
        {p.is_new && <span className="absolute left-2 top-2 rounded-full bg-card px-2 py-0.5 text-[10px] font-bold text-ink shadow-sm">{t('Yangi')}</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col py-0.5">
        <h3 className="line-clamp-2 text-[15.5px] font-semibold leading-snug">{p.name}</h3>
        {p.short_description && <p className="mt-1 line-clamp-2 text-[13px] leading-snug text-ink-3">{p.short_description}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
          <div className="min-w-0 leading-tight">
            {d > 0 && (
              <div className="mb-1 flex items-center gap-1.5">
                <span className="text-[12px] text-ink-4 line-through">{money(p.old_price!)}</span>
                <span className="rounded-md bg-brand-600 px-1.5 py-0.5 text-[10.5px] font-bold text-white">-{d}%</span>
              </div>
            )}
            <div className="text-[16.5px] font-bold tracking-tight text-ink">{money(p.price)}</div>
          </div>
          <AddButton p={p} size="sm" />
        </div>
      </div>
    </Link>
  );
}

export function ProductRowSkeleton() {
  return (
    <div className="flex gap-4 border-b border-line/[.07] py-4">
      <Skeleton className="h-[118px] w-[118px] shrink-0 rounded-[20px]" />
      <div className="flex flex-1 flex-col gap-2 py-1">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
        <div className="mt-auto flex items-center justify-between">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/** Horizontal, sticky category tabs */
export function CategoryTabs({ categories, active, onSelect, allLabel }: { categories: Category[] | null; active: string; onSelect: (slug: string) => void; allLabel?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  // keep the active tab visible
  useEffect(() => {
    const el = bar.current?.querySelector<HTMLElement>(`[data-slug="${active}"]`);
    if (el && bar.current) bar.current.scrollTo({ left: el.offsetLeft - 16, behavior: 'smooth' });
  }, [active]);
  return (
    <div className="sticky top-[calc(var(--hdr)+env(safe-area-inset-top))] z-[600] -mx-4 border-b border-line/5 bg-surface/95 backdrop-blur-xl sm:-mx-6 lg:mx-0">
      <div ref={bar} className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-0">
        {allLabel && (
          <button data-slug="" onClick={() => onSelect('')} className={cn('chip h-10 px-4 text-[13.5px]', active === '' ? 'bg-ink text-paper' : 'bg-card text-ink-2 ring-1 ring-line/5')}>
            {allLabel}
          </button>
        )}
        {!categories
          ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10 w-24 shrink-0 rounded-full" />)
          : categories.map((c) => (
              <button
                key={c.id}
                data-slug={c.slug}
                onClick={() => onSelect(c.slug)}
                className={cn('chip h-10 px-4 text-[13.5px]', active === c.slug ? 'bg-brand-600 text-white shadow-brand' : 'bg-card text-ink-2 ring-1 ring-line/5 hover:bg-surface-2')}
              >
                {catName(c)}
              </button>
            ))}
      </div>
    </div>
  );
}

/**
 * Full menu grouped by category: sticky tabs + sections. Tapping a tab scrolls to its section;
 * scrolling updates the active tab (scroll-spy).
 */
export function CatalogSections({ categories, products }: { categories: Category[] | null; products: ProductListItem[] | null }) {
  const [active, setActive] = useState('');
  const lock = useRef(0);
  const groups = (categories ?? [])
    .map((c) => ({ c, items: (products ?? []).filter((p) => p.category_id === c.id) }))
    .filter((g) => g.items.length);

  useEffect(() => {
    if (!groups.length) return;
    if (!active) setActive(groups[0].c.slug);
    const onScroll = () => {
      if (Date.now() < lock.current) return;
      const hdr = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hdr')) || 96;
      const line = hdr + 80;
      let current = groups[0].c.slug;
      for (const g of groups) {
        const el = document.getElementById(`cat-${g.c.slug}`);
        if (el && el.getBoundingClientRect().top <= line) current = g.c.slug;
      }
      setActive(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.length]);

  const select = (slug: string) => {
    setActive(slug);
    lock.current = Date.now() + 700;
    document.getElementById(`cat-${slug}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <CategoryTabs categories={categories} active={active} onSelect={select} />
      {!products || !categories ? (
        <div className="pt-2">{Array.from({ length: 5 }, (_, i) => <ProductRowSkeleton key={i} />)}</div>
      ) : (
        groups.map(({ c, items }) => (
          <section key={c.id} id={`cat-${c.slug}`} className="pt-6">
            <h2 className="text-[22px] font-bold tracking-tight">{catName(c)}</h2>
            <div className="lg:grid lg:grid-cols-2 lg:gap-x-10">
              {items.map((p) => (
                <ProductRow key={p.id} p={p} />
              ))}
            </div>
          </section>
        ))
      )}
    </>
  );
}
