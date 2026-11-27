import { Link, useNavigate } from 'react-router-dom';
import { money, cn } from '../lib/format';
import type { ProductListItem } from '../lib/types';
import { toast, useAuth, useCart } from '../store';
import Icon from './Icon';
import { FoodImage, Skeleton, Stars } from './ui';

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
    toast(`${p.name} savatchaga qo'shildi`, 'success', { label: 'Savatcha', onClick: () => navigate('/cart') });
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
      aria-label={active ? 'Sevimlilardan olib tashlash' : "Sevimlilarga qo'shish"}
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
      className={cn('btn-icon h-9 w-9 bg-white/90 backdrop-blur hover:bg-white', active ? 'text-brand-600' : 'text-ink-3', className)}
    >
      <Icon name="heart" size={18} filled={active} className={active ? 'animate-pop' : ''} />
    </button>
  );
}

export default function ProductCard({ product: p, priority, vertical }: { product: ProductListItem; priority?: boolean; vertical?: boolean }) {
  const quickAdd = useQuickAdd();
  const discount = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;

  return (
    <Link
      to={`/product/${p.slug}`}
      className={cn(
        'group relative flex rounded-3xl bg-white shadow-card transition duration-300 hover:-translate-y-0.5 hover:shadow-lift',
        vertical ? 'h-full flex-col' : 'gap-4 p-3 sm:flex-col sm:gap-0 sm:p-0',
        !p.is_available && 'opacity-70'
      )}
    >
      <div className={cn('relative shrink-0', vertical ? 'w-full' : 'w-32 sm:w-full')}>
        <FoodImage
          src={p.image}
          alt={p.name}
          width={600}
          eager={priority}
          category={p.category_slug}
          className={cn(
            'w-full [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105',
            vertical ? 'aspect-[4/3] rounded-t-3xl' : 'aspect-square rounded-2xl sm:aspect-[4/3] sm:rounded-b-none sm:rounded-t-3xl'
          )}
        />
        <div className="absolute left-2 top-2 flex flex-col gap-1 sm:left-3 sm:top-3">
          {discount > 0 && <span className="badge bg-brand-600 text-white ring-brand-600">-{discount}%</span>}
          {p.is_new && <span className="badge bg-ink text-white ring-ink">Yangi</span>}
        </div>
        <FavButton productId={p.id} className={cn('absolute right-2 top-2 sm:right-3 sm:top-3', vertical ? 'right-3 top-3' : 'hidden sm:inline-grid')} />
      </div>

      <div className={cn('flex min-w-0 flex-1 flex-col', vertical ? 'p-4 pt-3' : 'py-1 sm:p-4 sm:pt-3')}>
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug">{p.name}</h3>
        </div>
        {p.short_description && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-3">{p.short_description}</p>}
        <div className="mt-1.5 flex items-center gap-2">
          <Stars value={p.rating} />
          {p.weight && <span className="text-xs text-ink-4">· {p.weight}</span>}
        </div>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="leading-tight">
            {discount > 0 && <div className="text-xs text-ink-4 line-through">{money(p.old_price!)}</div>}
            <div className="text-base font-semibold">{money(p.price)}</div>
          </div>
          {p.is_available ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                quickAdd(p);
              }}
              className="grid h-10 w-10 place-items-center rounded-full bg-brand-600 text-white shadow-brand transition hover:bg-brand-700 active:scale-90"
              aria-label={`${p.name} — savatchaga qo'shish`}
            >
              <Icon name="plus" size={20} strokeWidth={2.4} />
            </button>
          ) : (
            <span className="rounded-full bg-surface px-3 py-1.5 text-xs font-medium text-ink-3">Tugagan</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex gap-4 rounded-3xl bg-white p-3 shadow-card sm:flex-col sm:gap-0 sm:p-0">
      <Skeleton className="aspect-square w-32 shrink-0 sm:aspect-[4/3] sm:w-full sm:rounded-b-none sm:rounded-t-3xl" />
      <div className="flex flex-1 flex-col gap-2 py-1 sm:p-4">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-1/2" />
        <div className="mt-auto flex items-center justify-between pt-3">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-10 w-10 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function ProductGrid({ products, loading, count = 8 }: { products?: ProductListItem[] | null; loading?: boolean; count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
      {loading && !products
        ? Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)
        : products?.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}
    </div>
  );
}
