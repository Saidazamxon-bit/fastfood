import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CatalogSections } from '../components/Catalog';
import Icon from '../components/Icon';
import { discountPct } from '../components/ProductCard';
import { ErrorState, FoodImage, Skeleton } from '../components/ui';
import { t } from '../lib/i18n';
import { cn, money } from '../lib/format';
import type { Banner, HomeData, ProductListItem } from '../lib/types';
import { useFetch } from '../lib/useFetch';

/** "Haqiqiy [Philly cheesesteak]" -> brackets become the accent colour */
export function Highlight({ text, className = 'text-brand-600' }: { text: string; className?: string }) {
  return (
    <>
      {text
        .split(/(\[[^\]]+\])/g)
        .filter(Boolean)
        .map((p, i) => (p.startsWith('[') ? <span key={i} className={className}>{p.slice(1, -1)}</span> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}

const plain = (s: string) => s.replace(/[[\]]/g, '');

function SmartLink({ to, className, children, label }: { to: string | null; className?: string; children: ReactNode; label?: string }) {
  if (!to) return <div className={className}>{children}</div>;
  return /^https?:/.test(to) ? (
    <a href={to} className={className} target="_blank" rel="noopener noreferrer" aria-label={label}>{children}</a>
  ) : (
    <Link to={to} className={className} aria-label={label}>{children}</Link>
  );
}

function SectionHeader({ title, to, linkLabel }: { title: string; to?: string; linkLabel?: string }) {
  return (
    <div className="mb-3.5 flex items-end justify-between gap-4">
      <h2 className="text-[21px] font-bold tracking-tight sm:text-2xl">{title}</h2>
      {to && (
        <Link to={to} className="group inline-flex shrink-0 items-center gap-1 pb-0.5 text-sm font-semibold text-brand-600">
          {linkLabel ?? t("Barchasini ko'rish")}
          <Icon name="right" size={16} strokeWidth={2.2} className="transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

function Rail({ children }: { children: ReactNode }) {
  return <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 lg:mx-0 lg:px-0">{children}</div>;
}

// ---------------------------------------------------------------- banners

/** Photo-first promo card: the image fills the card, the copy sits on a soft shade */
export function BannerCard({ b, priority }: { b: Banner; priority?: boolean }) {
  return (
    <SmartLink to={b.link} label={plain(b.title)} className="group relative block h-full overflow-hidden rounded-[26px] bg-night">
      <div className="absolute inset-0">
        <FoodImage src={b.image} alt={plain(b.title)} width={1000} eager={priority} className="h-full w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-[1.03]" />
      </div>
      <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />
      <div className="relative flex h-full max-w-[72%] flex-col justify-end p-5 text-white sm:max-w-[55%] sm:p-8">
        {b.badge && <span className="mb-2.5 w-fit rounded-full bg-brand-600 px-2.5 py-1 text-[11px] font-bold tracking-wide">{b.badge}</span>}
        <h3 className="text-balance text-[22px] font-bold leading-[1.15] tracking-tight sm:text-4xl">
          <Highlight text={b.title} className="text-[#ff7a6e]" />
        </h3>
        {b.subtitle && <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-snug text-white/80 sm:text-base">{b.subtitle}</p>}
        <span className="mt-3.5 inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-4 py-2 text-[13px] font-semibold text-night sm:mt-5">
          {t('Buyurtma berish')} <Icon name="right" size={15} strokeWidth={2.4} />
        </span>
      </div>
    </SmartLink>
  );
}

function HeroCarousel({ banners }: { banners?: Banner[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const paused = useRef(false);
  const count = banners?.length ?? 0;
  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);
  useEffect(() => {
    if (count < 2) return;
    const id = setInterval(() => !paused.current && document.visibilityState === 'visible' && goTo((active + 1) % count), 5000);
    return () => clearInterval(id);
  }, [active, count, goTo]);

  if (!banners) return <Skeleton className="aspect-[16/9.5] rounded-[26px] sm:aspect-[16/6]" />;
  if (!count) return null;
  return (
    <div onPointerDown={() => (paused.current = true)} onPointerUp={() => setTimeout(() => (paused.current = false), 4000)} onMouseEnter={() => (paused.current = true)} onMouseLeave={() => (paused.current = false)}>
      <div
        ref={track}
        onScroll={(e) => setActive(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory overflow-x-auto sm:mx-0"
        aria-roledescription="carousel"
      >
        {banners.map((b, i) => (
          <div key={b.id} className="aspect-[16/9.5] w-full shrink-0 snap-center px-4 sm:aspect-[16/6] sm:px-0" aria-roledescription="slide" aria-label={`${i + 1} / ${count}`}>
            <BannerCard b={b} priority={i === 0} />
          </div>
        ))}
      </div>
      {count > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {banners.map((b, i) => (
            <button key={b.id} onClick={() => goTo(i)} aria-label={`${i + 1}`} className={cn('h-1.5 rounded-full transition-all duration-300', i === active ? 'w-6 bg-brand-600' : 'w-1.5 bg-ink/15')} />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- coupons & what's new

function CouponCard({ p }: { p: ProductListItem }) {
  const d = discountPct(p);
  return (
    <Link to={`/product/${p.slug}`} className="group w-[148px] shrink-0 snap-start sm:w-[176px]">
      <div className="relative overflow-hidden rounded-[22px] bg-card shadow-card">
        <FoodImage src={p.image} alt={p.name} width={400} category={p.category_slug} className="aspect-square w-full [&_img]:transition-transform [&_img]:duration-500 group-hover:[&_img]:scale-105" />
        {d > 0 && <span className="absolute left-2.5 top-2.5 rounded-full bg-brand-600 px-2.5 py-1 text-[12px] font-bold text-white shadow-sm">-{d}%</span>}
      </div>
      <div className="px-1 pt-2.5">
        <div className="line-clamp-2 text-[13.5px] font-semibold leading-snug">{p.name}</div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-sm font-bold">{money(p.price)}</span>
          {p.old_price && <span className="text-[11px] text-ink-4 line-through">{money(p.old_price)}</span>}
        </div>
      </div>
    </Link>
  );
}

function FreshCard({ p }: { p: ProductListItem }) {
  return (
    <Link to={`/product/${p.slug}`} className="group w-[84%] shrink-0 snap-start sm:w-[440px]">
      <div className="relative overflow-hidden rounded-[24px] bg-night">
        <FoodImage src={p.image} alt={p.name} width={900} category={p.category_slug} className="aspect-[16/10] w-full [&_img]:transition-transform [&_img]:duration-700 group-hover:[&_img]:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
        <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold tracking-wide text-night">{t('YANGI')}</span>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 text-white">
          <div className="min-w-0">
            <h3 className="line-clamp-2 text-[19px] font-bold leading-tight tracking-tight">{p.name}</h3>
            <div className="mt-1 text-sm font-semibold text-white/85">{money(p.price)}</div>
          </div>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-brand transition group-active:scale-95" aria-label={t("Sinab ko'rish")}>
            <Icon name="right" size={20} strokeWidth={2.4} />
          </span>
        </div>
      </div>
    </Link>
  );
}

// ---------------------------------------------------------------- page

export default function Home() {
  const home = useFetch<HomeData>('/home');
  const products = useFetch<ProductListItem[]>('/products');
  const data = home.data;

  if (home.error && !data) return <ErrorState message={t(home.error.message)} onRetry={home.reload} />;

  return (
    <div className="container-x pt-3 sm:pt-6">
      <section aria-label={t('Aksiyalar')}>
        <HeroCarousel banners={data?.banners} />
      </section>

      {(!data || data.deals.length > 0) && (
        <section className="mt-8">
          <SectionHeader title={t('Maxsus takliflar')} to="/promotions" />
          <Rail>
            {!data
              ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="aspect-[148/210] w-[148px] shrink-0 rounded-[22px]" />)
              : data.deals.map((p) => <CouponCard key={p.id} p={p} />)}
          </Rail>
        </section>
      )}

      {(!data || data.fresh.length > 0) && (
        <section className="mt-8">
          <SectionHeader title={t('Yangiliklar')} />
          <Rail>
            {!data
              ? Array.from({ length: 2 }, (_, i) => <Skeleton key={i} className="aspect-[16/10] w-[84%] shrink-0 rounded-[24px] sm:w-[440px]" />)
              : data.fresh.map((p) => <FreshCard key={p.id} p={p} />)}
          </Rail>
        </section>
      )}

      <section className="mt-6" aria-label={t('Menyu')}>
        <CatalogSections categories={data?.categories ?? null} products={products.data} />
      </section>
    </div>
  );
}
