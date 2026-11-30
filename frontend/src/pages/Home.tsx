import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/Icon';
import ProductCard, { discountPct } from '../components/ProductCard';
import { ErrorState, FoodImage, Skeleton } from '../components/ui';
import { cn, money } from '../lib/format';
import type { Banner, Category, HomeData, ProductListItem } from '../lib/types';
import { useFetch } from '../lib/useFetch';

/** "Haqiqiy [Philly cheesesteak]" -> brackets become brand-red highlight */
function Highlight({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\])/g).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('[') ? (
          <span key={i} className="text-brand-600">{p.slice(1, -1)}</span>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </>
  );
}

const plain = (t: string) => t.replace(/[[\]]/g, '');

function SmartLink({ to, className, children, label }: { to: string | null; className?: string; children: ReactNode; label?: string }) {
  if (!to) return <div className={className}>{children}</div>;
  return /^https?:/.test(to) ? (
    <a href={to} className={className} target="_blank" rel="noopener noreferrer" aria-label={label}>{children}</a>
  ) : (
    <Link to={to} className={className} aria-label={label}>{children}</Link>
  );
}

function SectionHeader({ title, to, linkLabel = "Barchasini ko'rish" }: { title: string; to?: string; linkLabel?: string }) {
  return (
    <div className="mb-3.5 flex items-end justify-between gap-4 sm:mb-5">
      <h2 className="text-[21px] font-bold tracking-tight sm:text-2xl">{title}</h2>
      {to && (
        <Link to={to} className="group inline-flex shrink-0 items-center gap-1 pb-0.5 text-sm font-semibold text-brand-600">
          {linkLabel}
          <Icon name="right" size={16} strokeWidth={2.2} className="transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

/** Horizontally scrolling row that bleeds to the screen edge on phones */
function Rail({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:px-0', className)}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- hero

export function BannerCard({ b, priority }: { b: Banner; priority?: boolean }) {
  return (
    <div className="relative flex h-full overflow-hidden rounded-[28px] bg-card shadow-card">
      <div className="relative z-10 flex w-[58%] flex-col p-5 sm:w-1/2 sm:p-8">
        {b.badge && <span className="mb-3 w-fit rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-brand-600">{b.badge}</span>}
        <h3 className="line-clamp-3 text-balance text-[21px] font-bold leading-[1.15] tracking-tight sm:text-4xl">
          <Highlight text={b.title} />
        </h3>
        {b.subtitle && <p className="mt-2 line-clamp-2 text-[12.5px] leading-snug text-ink-3 sm:line-clamp-3 sm:text-base sm:leading-relaxed">{b.subtitle}</p>}
        <SmartLink to={b.link} className="btn-primary mt-auto w-fit px-5 py-3 pt-3 sm:mt-6" label={plain(b.title)}>
          Buyurtma berish
        </SmartLink>
      </div>
      <div className="absolute inset-y-0 right-0 w-[52%] sm:w-1/2">
        <FoodImage src={b.image} alt={plain(b.title)} width={800} eager={priority} className="h-full w-full [&_img]:object-cover" />
        <div className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-card to-transparent" />
      </div>
    </div>
  );
}

function HeroCarousel({ banners }: { banners?: Banner[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const paused = useRef(false);
  const count = banners?.length ?? 0;

  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);

  // auto-advance every 5s, paused while the user touches the carousel
  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => {
      if (!paused.current && document.visibilityState === 'visible') goTo((active + 1) % count);
    }, 5000);
    return () => clearInterval(id);
  }, [active, count, goTo]);

  if (!banners) return <Skeleton className="h-[248px] rounded-[28px] sm:h-[360px]" />;
  if (!count) return null;

  return (
    <div
      onPointerDown={() => (paused.current = true)}
      onPointerUp={() => setTimeout(() => (paused.current = false), 4000)}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
    >
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setActive(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory overflow-x-auto sm:mx-0"
        aria-roledescription="carousel"
      >
        {banners.map((b, i) => (
          <div key={b.id} className="h-[248px] w-full shrink-0 snap-center px-4 sm:h-[360px] sm:px-0" aria-roledescription="slide" aria-label={`${i + 1} / ${count}`}>
            <BannerCard b={b} priority={i === 0} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {banners.map((b, i) => (
            <button
              key={b.id}
              onClick={() => goTo(i)}
              aria-label={`${i + 1}-banner`}
              className={cn('h-1.5 rounded-full transition-all duration-300', i === active ? 'w-6 bg-brand-600' : 'w-1.5 bg-ink/15')}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- coupons

function CouponCard({ p }: { p: ProductListItem }) {
  const d = discountPct(p);
  return (
    <Link to={`/product/${p.slug}`} className="group w-[152px] shrink-0 snap-start sm:w-[180px]">
      <div className="relative overflow-hidden rounded-[22px] bg-card shadow-card">
        <FoodImage src={p.image} alt={p.name} width={400} category={p.category_slug} className="aspect-square w-full [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-brand-600/90 to-transparent" />
        {d > 0 && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-card px-2.5 py-1 text-[12px] font-bold text-brand-600 shadow-sm">-{d}%</span>
        )}
      </div>
      <div className="px-1 pt-2.5">
        <div className="line-clamp-2 text-[13.5px] font-semibold leading-snug">{p.name}</div>
        <div className="mt-1 flex items-baseline gap-1.5">
          <span className="text-sm font-bold text-brand-600">{money(p.price)}</span>
          {p.old_price && <span className="text-[11px] text-ink-4 line-through">{money(p.old_price)}</span>}
        </div>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------- what's new

function FreshCard({ p }: { p: ProductListItem & { description?: string | null } }) {
  return (
    <Link to={`/product/${p.slug}`} className="group w-[86%] shrink-0 snap-start sm:w-[460px]">
      <div className="overflow-hidden rounded-[26px] bg-card shadow-card">
        <div className="relative">
          <FoodImage src={p.image} alt={p.name} width={900} category={p.category_slug} className="aspect-[16/10] w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <span className="absolute right-3 top-3 rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold tracking-wide text-white">YANGI</span>
          <div className="absolute inset-x-0 bottom-0 p-4 text-white">
            <h3 className="text-[22px] font-bold leading-tight tracking-tight drop-shadow sm:text-[26px]">{p.name}</h3>
            {p.short_description && <p className="mt-1 line-clamp-1 text-[13px] text-white/80">{p.short_description}</p>}
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 p-3 pl-4">
          <span className="btn-primary px-5 py-2.5 text-sm">Sinab ko'rish</span>
          <span className="text-right">
            <span className="block text-[11px] text-ink-4">narxi</span>
            <span className="text-base font-bold">{money(p.price)}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------- popular

function PopularCard({ p }: { p: ProductListItem }) {
  return (
    <div className="w-[168px] shrink-0 snap-start sm:w-[220px]">
      <ProductCard product={p} />
    </div>
  );
}

// ---------------------------------------------------------------- categories

function CategoryTile({ c }: { c: Category }) {
  return (
    <Link to={`/menu?category=${c.slug}`} className="group relative block overflow-hidden rounded-[22px] bg-card shadow-card active:scale-[.98]">
      <FoodImage src={c.cover ?? null} alt={c.name} width={500} category={c.slug} className="aspect-[4/3] w-full [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3">
        <div className="min-w-0 text-white">
          <div className="truncate text-[15px] font-bold leading-tight">{c.name}</div>
          <div className="text-[11px] text-white/75">{c.products_count} ta taom</div>
        </div>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/20 text-white backdrop-blur transition group-hover:bg-brand-600">
          <Icon name="right" size={16} strokeWidth={2.2} />
        </span>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------- page

export default function Home() {
  const { data, error, reload } = useFetch<HomeData>('/home');

  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  return (
    <div className="container-x space-y-9 pt-3 sm:space-y-14 sm:pt-6">
      <section aria-label="Aksiyalar">
        <HeroCarousel banners={data?.banners} />
      </section>

      {(!data || data.deals.length > 0) && (
        <section>
          <SectionHeader title="Maxsus takliflar" to="/promotions" />
          <Rail>
            {!data
              ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-[152/220] w-[152px] shrink-0 rounded-[22px] sm:w-[180px]" />)
              : data.deals.map((p) => <CouponCard key={p.id} p={p} />)}
          </Rail>
        </section>
      )}

      {(!data || data.fresh.length > 0) && (
        <section>
          <SectionHeader title="Nimalar yangilik?" to="/menu" linkLabel="Menyu" />
          <Rail>
            {!data
              ? Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="aspect-[16/14] w-[86%] shrink-0 rounded-[26px] sm:w-[460px]" />)
              : data.fresh.map((p) => <FreshCard key={p.id} p={p} />)}
          </Rail>
        </section>
      )}

      <section>
        <SectionHeader title="Mashhur taomlar" to="/menu?sort=bestsellers" />
        <Rail>
          {!data
            ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-[168/270] w-[168px] shrink-0 rounded-3xl sm:w-[220px]" />)
            : data.popular.map((p) => <PopularCard key={p.id} p={p} />)}
        </Rail>
      </section>

      <section>
        <SectionHeader title="Kategoriyalar" to="/menu" linkLabel="To'liq menyu" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
          {!data
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="aspect-[4/3] rounded-[22px]" />)
            : data.categories.map((c) => <CategoryTile key={c.id} c={c} />)}
        </div>
      </section>
    </div>
  );
}

