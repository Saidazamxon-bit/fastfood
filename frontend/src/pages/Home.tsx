import { Link } from 'react-router-dom';
import Icon, { type IconName } from '../components/Icon';
import ProductCard, { ProductGrid } from '../components/ProductCard';
import { ErrorState, FoodImage, Skeleton } from '../components/ui';
import { money, num } from '../lib/format';
import type { Banner, Category, HomeData } from '../lib/types';
import { useFetch } from '../lib/useFetch';
import { useConfig } from '../store';

function Hero({ stats }: { stats?: HomeData['stats'] }) {
  const config = useConfig((s) => s.config);
  return (
    <section className="container-x pt-4 sm:pt-6">
      <div className="relative overflow-hidden rounded-4xl bg-ink text-white">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-flame-500/20 blur-3xl" />
        <div className="relative grid items-center gap-6 p-6 sm:p-10 md:grid-cols-2 lg:p-14">
          <div className="order-2 md:order-1">
            <span className="hidden items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 sm:inline-flex text-xs font-medium text-white/80 ring-1 ring-white/10">
              <Icon name="flame" size={14} className="text-brand-500" /> Cheesesteak &amp; Burgers
            </span>
            <h1 className="mt-4 text-balance text-[2.1rem] font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Haqiqiy cheesesteak.
              <br />
              <span className="text-brand-500">{config?.delivery.time_max ?? 45} daqiqada</span> eshigingizda.
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/60 sm:text-base">
              Yupqa mol go'shti, mo'l eritilgan pishloq va qarsildoq bulochka. Cheesesteak, burger va kombo to'plamlar — har buyurtmadan {config?.bonus.percent ?? 5}% keshbek.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/menu" className="btn-primary px-6 py-3.5 text-base">
                Buyurtma berish <Icon name="right" size={18} />
              </Link>
              <Link to="/promotions" className="btn rounded-2xl bg-white/10 px-6 py-3.5 text-base text-white ring-1 ring-white/15 hover:bg-white/15">
                Aksiyalar
              </Link>
            </div>
            <dl className="mt-8 grid max-w-md grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <div>
                <dt className="text-xs text-white/50">Yetkazish</dt>
                <dd className="mt-1 text-lg font-semibold">{config ? `${config.delivery.time_min}–${config.delivery.time_max}` : '30–45'} daq</dd>
              </div>
              <div>
                <dt className="text-xs text-white/50">Reyting</dt>
                <dd className="mt-1 flex items-center gap-1 text-lg font-semibold">
                  <Icon name="star" size={16} filled className="text-amber-400" strokeWidth={1} /> {stats?.avg_rating?.toFixed(1) ?? '4.8'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-white/50">Buyurtmalar</dt>
                <dd className="mt-1 text-lg font-semibold">{stats ? `${num(stats.delivered_orders)}+` : '—'}</dd>
              </div>
            </dl>
          </div>
          <div className="relative order-1 md:order-2">
            <div className="relative overflow-hidden rounded-[2rem] ring-1 ring-white/10">
              <img
                src="/img/menu/classic-cheesesteak.jpg"
                alt="Classic Philly Cheesesteak"
                width={800}
                height={600}
                className="aspect-[4/3] w-full object-cover"
                onError={(e) => ((e.currentTarget as HTMLImageElement).src = '/img/menu/banner-3.jpg')}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/50 via-transparent to-transparent" />
            </div>
            {config && config.delivery.free_from > 0 && (
              <div className="absolute -bottom-3 left-4 hidden rounded-2xl bg-white px-4 py-3 text-ink shadow-lift sm:block">
                <div className="text-[11px] text-ink-3">Bepul yetkazish</div>
                <div className="text-sm font-semibold">{money(config.delivery.free_from)} dan</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

const CAT_TONES = ['bg-orange-50', 'bg-amber-50', 'bg-red-50', 'bg-rose-50', 'bg-yellow-50', 'bg-sky-50', 'bg-lime-50', 'bg-stone-100'];

function Categories({ categories }: { categories?: Category[] }) {
  return (
    <section className="container-x mt-10">
      <div className="mb-4 flex items-end justify-between">
        <h2 className="section-title">Kategoriyalar</h2>
        <Link to="/menu" className="text-sm font-medium text-brand-600 hover:text-brand-700">Barchasi</Link>
      </div>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-8">
        {!categories
          ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28 w-24 shrink-0 rounded-3xl sm:w-auto" />)
          : categories.map((c, i) => (
              <Link
                key={c.id}
                to={`/menu?category=${c.slug}`}
                className="group flex w-24 shrink-0 flex-col items-center gap-2 rounded-3xl bg-white p-3 pb-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift sm:w-auto"
              >
                <span className={`grid h-14 w-14 place-items-center rounded-2xl text-3xl transition group-hover:scale-110 ${CAT_TONES[i % CAT_TONES.length]}`}>{c.icon}</span>
                <span className="text-center text-xs font-medium leading-tight">{c.name}</span>
              </Link>
            ))}
      </div>
    </section>
  );
}

export function BannerCard({ b }: { b: Banner }) {
  const inner = (
    <div className="relative flex h-44 overflow-hidden rounded-4xl p-6 text-white sm:h-52" style={{ backgroundColor: b.bg_color }}>
      <div className="relative z-10 flex max-w-[60%] flex-col">
        {b.badge && <span className="mb-2 w-fit rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold backdrop-blur">{b.badge}</span>}
        <h3 className="text-lg font-semibold leading-tight sm:text-xl">{b.title}</h3>
        {b.subtitle && <p className="mt-1.5 line-clamp-2 text-xs text-white/75 sm:text-sm">{b.subtitle}</p>}
        <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold">Batafsil <Icon name="right" size={14} /></span>
      </div>
      <FoodImage src={b.image} alt={b.title} width={500} className="absolute -right-6 bottom-0 top-0 w-1/2 rounded-l-[3rem] opacity-95" />
    </div>
  );
  if (!b.link) return inner;
  return /^https?:/.test(b.link) ? (
    <a href={b.link} target="_blank" rel="noopener noreferrer">{inner}</a>
  ) : (
    <Link to={b.link}>{inner}</Link>
  );
}

function Banners({ banners }: { banners?: Banner[] }) {
  if (banners && !banners.length) return null;
  return (
    <section className="container-x mt-10">
      <div className="mb-4 flex items-end justify-between">
        <h2 className="section-title">Aksiyalar</h2>
        <Link to="/promotions" className="text-sm font-medium text-brand-600 hover:text-brand-700">Barchasi</Link>
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-3">
        {!banners
          ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-44 w-[85%] shrink-0 rounded-4xl sm:h-52 sm:w-auto" />)
          : banners.map((b) => (
              <div key={b.id} className="w-[85%] shrink-0 snap-start sm:w-auto">
                <BannerCard b={b} />
              </div>
            ))}
      </div>
    </section>
  );
}

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: 'flame', title: 'Faqat yangi tayyorlangan', text: "Go'sht va kotletlar grilda, buyurtmangizdan so'ng pishiriladi. Bulochkalar har kuni yangi." },
  { icon: 'truck', title: 'Tezkor yetkazish', text: "O'z kuryerlarimiz termosumkalarda issiq holda olib boradi. Buyurtmani onlayn kuzating." },
  { icon: 'gift', title: 'Har buyurtmada bonus', text: "Ro'yxatdan o'ting va har xariddan keshbek oling. Bonuslar bilan keyingi buyurtmani to'lang." },
];

function About() {
  const config = useConfig((s) => s.config);
  return (
    <section className="container-x mt-16">
      <div className="grid gap-8 rounded-4xl bg-white p-6 shadow-card sm:p-10 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand-600">Biz haqimizda</span>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Cheesesteak va burgerlar — sifatga shoshilmaymiz</h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-3">{config?.restaurant.about}</p>
          {config?.restaurant.address && (
            <p className="mt-4 flex items-center gap-2 text-sm text-ink-2">
              <Icon name="store" size={18} className="text-brand-600" /> {config.restaurant.address}
            </p>
          )}
        </div>
        <div className="grid gap-4 sm:grid-cols-3 lg:col-span-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-3xl bg-surface p-5">
              <div className="grid h-11 w-11 place-items-center rounded-2xl bg-ink text-white">
                <Icon name={f.icon} size={20} />
              </div>
              <h3 className="mt-4 font-semibold">{f.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-3">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { data, error, loading, reload } = useFetch<HomeData>('/home');

  return (
    <>
      <Hero stats={data?.stats} />
      {error && !data ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <>
          <Categories categories={data?.categories} />
          <Banners banners={data?.banners} />

          <section className="container-x mt-12">
            <div className="mb-4 flex items-end justify-between">
              <div>
                <h2 className="section-title">Mashhur taomlar</h2>
                <p className="mt-1 text-sm text-ink-3">Mijozlarimiz eng ko'p tanlaydiganlari</p>
              </div>
              <Link to="/menu" className="hidden text-sm font-medium text-brand-600 hover:text-brand-700 sm:block">To'liq menyu</Link>
            </div>
            <ProductGrid products={data?.popular} loading={loading} />
          </section>

          {(loading || (data?.deals.length ?? 0) > 0) && (
            <section className="container-x mt-12">
              <h2 className="section-title mb-4">Chegirmadagi taomlar</h2>
              <ProductGrid products={data?.deals} loading={loading} count={4} />
            </section>
          )}

          <section className="mt-12">
            <div className="container-x mb-4">
              <h2 className="section-title">Eng ko'p sotilganlar</h2>
            </div>
            <div className="container-x">
              <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
                {!data
                  ? Array.from({ length: 5 }, (_, i) => (
                      <div key={i} className="w-64 shrink-0">
                        <Skeleton className="h-80 rounded-3xl" />
                      </div>
                    ))
                  : data.bestsellers.map((p) => (
                      <div key={p.id} className="w-64 shrink-0">
                        <ProductCard product={p} vertical />
                      </div>
                    ))}
              </div>
            </div>
          </section>

          <About />
        </>
      )}
    </>
  );
}
