import { Link, useNavigate } from 'react-router-dom';
import { money, cn } from '../lib/format';
import type { ProductListItem } from '../lib/types';
import { toast, useAuth, useCart } from '../store';
import Icon from './Icon';
import { FoodImage, Skeleton } from './ui';
import { t } from '../lib/i18n';

export function useQuickAdd() {
  const add = useCart((s) => s.add);
  const navigate = useNavigate();
  return (p: ProductListItem) => {
    if (!p.is_available) return;
    add({
      product_id: p.id,
      slug: p.slug,
      name: p.name,
      image: p.image,
      quantity: 1,
      unit_price: p.price,
      size_id: null,
      sauce_id: null,
      extra_ids: [],
      options_label: '',
    });
    toast(t("{name} savatchaga qo'shildi", { name: p.name }), 'success', { label: 'Savatcha', onClick: () => navigate('/cart') });
  };
}

export function FavButton({ productId, className }: { productId: number; className?: string }) {
  const user = useAuth((s) => s.user);
  const toggle = useAuth((s) => s.toggleFavorite);
  const navigate = useNavigate();
  const active = !!user?.favorites.includes(productId);
  return (
    <button
      type="button"
      aria-label={active ? t('Sevimlilardan olib tashlash') : t("Sevimlilarga qo'shish")}
      aria-pressed={active}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!user) {
          toast('Sevimlilar uchun tizimga kiring', 'default', { label: 'Kirish', onClick: () => navigate('/login') });
          return;
        }
        toggle(productId).catch(() => toast("Saqlab bo'lmadi", 'error'));
      }}
      className={cn('btn-icon h-9 w-9 bg-card/90 backdrop-blur hover:bg-card', active ? 'text-brand-600' : 'text-ink-3', className)}
    >
      <Icon name="heart" size={18} filled={active} className={active ? 'animate-pop' : ''} />
    </button>
  );
}

export function discountPct(p: { price: number; old_price: number | null }) {
  return p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
}

export function AddButton({ p, size = 'md' }: { p: ProductListItem; size?: 'sm' | 'md' }) {
  const quickAdd = useQuickAdd();
  if (!p.is_available) return <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-3">{t('Tugagan')}</span>;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        quickAdd(p);
      }}
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-brand transition hover:bg-brand-700 active:scale-90',
        size === 'sm' ? 'h-9 w-9' : 'h-10 w-10'
      )}
      aria-label={`${p.name} — ${t("savatchaga qo'shish")}`}
    >
      <Icon name="plus" size={size === 'sm' ? 18 : 20} strokeWidth={2.4} />
    </button>
  );
}

/**
 * Vertical product card — used in grids (2 columns on phones) and horizontal carousels.
 * `vertical` is kept for backwards compatibility (all cards are vertical now).
 */
export default function ProductCard({ product: p, priority }: { product: ProductListItem; priority?: boolean; vertical?: boolean }) {
  const discount = discountPct(p);
  return (
    <Link
      to={`/product/${p.slug}`}
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-3xl bg-card shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-lift active:scale-[.99]',
        !p.is_available && 'opacity-70'
      )}
    >
      <div className="relative p-2 pb-0">
        <FoodImage
          src={p.image}
          alt={p.name}
          width={600}
          eager={priority}
          category={p.category_slug}
          className="aspect-square w-full rounded-[20px] sm:aspect-[4/3] [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105"
        />
        <div className="absolute left-4 top-4 flex flex-col items-start gap-1">
          {discount > 0 && <span className="badge bg-brand-600 text-white ring-brand-600">-{discount}%</span>}
          {p.is_new && <span className="badge bg-card text-ink ring-line/10">{t('Yangi')}</span>}
        </div>
        <FavButton productId={p.id} className="absolute right-4 top-4 h-8 w-8" />
      </div>
      <div className="flex flex-1 flex-col p-3 pt-2.5 sm:p-4 sm:pt-3">
        <h3 className="line-clamp-2 text-[14px] font-semibold leading-snug sm:text-[15px]">{p.name}</h3>
        {p.short_description && <p className="mt-0.5 line-clamp-1 text-xs text-ink-3 sm:line-clamp-2">{p.short_description}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0 leading-tight">
            {discount > 0 && <div className="text-[11px] text-ink-4 line-through">{money(p.old_price!)}</div>}
            <div className={cn('truncate text-[15px] font-bold', discount > 0 && 'text-brand-600')}>{money(p.price)}</div>
          </div>
          <AddButton p={p} size="sm" />
        </div>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-3xl bg-card p-2 shadow-card">
      <Skeleton className="aspect-square w-full rounded-[20px] sm:aspect-[4/3]" />
      <div className="space-y-2 p-1.5 pt-3">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-3 w-3/5" />
        <div className="flex items-center justify-between pt-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-9 w-9 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products, loading, count = 8 }: { products?: ProductListItem[] | null; loading?: boolean; count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
      {loading && !products
        ? Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
    </div>
  );
}
