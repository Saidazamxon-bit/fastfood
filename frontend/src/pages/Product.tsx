import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import ProductCard, { FavButton } from '../components/ProductCard';
import { EmptyState, ErrorState, FoodImage, QtyStepper, Skeleton, Stars } from '../components/ui';
import { cn, money } from '../lib/format';
import type { Product as ProductT, ProductOption } from '../lib/types';
import { useFetch } from '../lib/useFetch';
import { toast, useCart } from '../store';
import { catName, t } from '../lib/i18n';

function OptionRow({ o, selected, onClick, type }: { o: ProductOption; selected: boolean; onClick: () => void; type: 'radio' | 'checkbox' }) {
  return (
    <button
      type="button"
      role={type}
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm ring-1 transition',
        selected ? 'bg-brand-50 ring-brand-500' : 'bg-card ring-line/10 hover:bg-surface'
      )}
    >
      <span
        className={cn(
          'grid h-5 w-5 shrink-0 place-items-center border-2 transition',
          type === 'radio' ? 'rounded-full' : 'rounded-md',
          selected ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-4'
        )}
      >
        {selected && (type === 'radio' ? <span className="h-2 w-2 rounded-full bg-card" /> : <Icon name="check" size={12} strokeWidth={3} />)}
      </span>
      <span className="flex-1 font-medium">{o.name}</span>
      <span className={cn('tabular-nums', o.price ? 'text-ink' : 'text-ink-4')}>{o.price ? `+${money(o.price)}` : t('Bepul')}</span>
    </button>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-x grid gap-8 pt-6 md:grid-cols-2">
      <Skeleton className="aspect-square rounded-4xl" />
      <div className="space-y-4">
        <Skeleton className="h-9 w-2/3" />
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

export default function Product() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data: p, error, loading, reload } = useFetch<ProductT>(`/products/${encodeURIComponent(slug ?? '')}`);
  const add = useCart((s) => s.add);

  const [qty, setQty] = useState(1);
  const [sizeId, setSizeId] = useState<number | null>(null);
  const [sauceId, setSauceId] = useState<number | null>(null);
  const [extras, setExtras] = useState<number[]>([]);

  useEffect(() => {
    if (!p) return;
    setQty(1);
    setExtras([]);
    setSizeId(p.options.size.find((o) => o.is_default)?.id ?? p.options.size[0]?.id ?? null);
    setSauceId(p.options.sauce.find((o) => o.is_default)?.id ?? null);
  }, [p]);

  const unitPrice = useMemo(() => {
    if (!p) return 0;
    const size = p.options.size.find((o) => o.id === sizeId)?.price ?? 0;
    const sauce = p.options.sauce.find((o) => o.id === sauceId)?.price ?? 0;
    const ex = p.options.extra.filter((o) => extras.includes(o.id)).reduce((s, o) => s + o.price, 0);
    return p.price + size + sauce + ex;
  }, [p, sizeId, sauceId, extras]);

  if (loading && !p) return <ProductSkeleton />;
  if (error?.status === 404) return <EmptyState icon="search" title={t('Mahsulot topilmadi')} text={t('Ehtimol, u menyudan olib tashlangan.')} action={<Link to="/menu" className="btn-dark">{t('Menyuga qaytish')}</Link>} />;
  if (error || !p) return <ErrorState message={t(error?.message ?? 'Xatolik')} onRetry={reload} />;

  const discount = p.old_price && p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  const label = [
    p.options.size.find((o) => o.id === sizeId)?.name,
    ...p.options.extra.filter((o) => extras.includes(o.id)).map((o) => `+ ${o.name}`),
    p.options.sauce.find((o) => o.id === sauceId)?.name && `Sous: ${p.options.sauce.find((o) => o.id === sauceId)?.name}`,
  ]
    .filter(Boolean)
    .join(', ');

  const addToCart = () => {
    add({ product_id: p.id, slug: p.slug, name: p.name, image: p.image, quantity: qty, unit_price: unitPrice, size_id: sizeId, sauce_id: sauceId, extra_ids: extras, options_label: label });
    toast(t("{name} savatchaga qo'shildi", { name: p.name }), 'success', { label: 'Savatcha', onClick: () => navigate('/cart') });
  };

  return (
    <div className="md:pt-6">
      <div className="container-x grid gap-0 md:grid-cols-2 md:gap-10 [&>*]:min-w-0">
        {/* image */}
        <div className="relative -mx-4 md:mx-0">
          <div className="relative overflow-hidden bg-surface-2 md:sticky md:top-28 md:rounded-[32px]">
            <FoodImage src={p.image} alt={p.name} width={1000} eager category={p.category_slug} className="aspect-[4/3.4] w-full sm:aspect-[4/3]" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/30 to-transparent md:hidden" />
            <div className="absolute left-4 right-4 top-4 z-10 flex justify-between md:hidden">
              <button
                onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/menu'))}
                className="btn-icon h-10 w-10 bg-card/95 text-ink shadow-card backdrop-blur"
                aria-label={t('Orqaga')}
              >
                <Icon name="left" size={22} />
              </button>
              <FavButton productId={p.id} className="h-10 w-10 bg-card/95 shadow-card" />
            </div>
            {discount > 0 && <span className="badge absolute bottom-10 left-4 bg-brand-600 px-3 py-1.5 text-xs text-white ring-brand-600 md:bottom-4">-{discount}% chegirma</span>}
          </div>
        </div>

        {/* details */}
        <div className="relative z-10 -mx-4 -mt-6 rounded-t-[28px] bg-surface px-4 pt-6 md:mx-0 md:mt-0 md:px-0 md:pt-0">
          <nav className="mb-3 hidden items-center gap-1 text-xs text-ink-3 md:flex" aria-label={t('Breadcrumb')}>
            <Link to="/menu" className="hover:text-ink">{t('Menyu')}</Link>
            <Icon name="right" size={12} />
            <Link to={`/menu?category=${p.category_slug}`} className="hover:text-ink">{catName({ slug: p.category_slug, name: p.category_name })}</Link>
          </nav>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{p.name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <Stars value={p.rating} count={p.rating_count} />
                <span className="inline-flex items-center gap-1 text-xs text-ink-3">
                  <Icon name="flame" size={14} className="text-brand-600" /> {p.sold_count.toLocaleString('ru-RU')} marta buyurtma qilingan
                </span>
              </div>
            </div>
            <div className="hidden md:block">
              <FavButton productId={p.id} className="bg-card shadow-card" />
            </div>
          </div>

          <div className="mt-4 flex items-end gap-3">
            <span className="text-2xl font-bold">{money(p.price)}</span>
            {discount > 0 && <span className="pb-0.5 text-sm text-ink-4 line-through">{money(p.old_price!)}</span>}
          </div>

          {p.description && <p className="mt-4 text-sm leading-relaxed text-ink-3">{p.description}</p>}

          <div className="mt-4 flex flex-wrap gap-2 text-xs text-ink-3">
            {p.weight && <span className="rounded-full bg-card px-3 py-1.5 ring-1 ring-line/5">{p.weight}</span>}
            {p.calories && <span className="rounded-full bg-card px-3 py-1.5 ring-1 ring-line/5">{p.calories} kkal</span>}
          </div>

          {p.ingredients.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-3 text-base font-semibold">{t('Tarkibi')}</h2>
              <div className="flex flex-wrap gap-2">
                {p.ingredients.map((i) => (
                  <span key={i} className="rounded-xl bg-card px-3 py-2 text-xs font-medium shadow-card">{i}</span>
                ))}
              </div>
            </section>
          )}

          {p.options.size.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-3 text-base font-semibold">{t('Hajmi')}</h2>
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-card p-1.5 shadow-card sm:grid-cols-3" role="radiogroup" aria-label={t('Hajm')}>
                {p.options.size.map((o) => (
                  <button
                    key={o.id}
                    role="radio"
                    aria-checked={sizeId === o.id}
                    onClick={() => setSizeId(o.id)}
                    className={cn('rounded-xl px-3 py-2.5 text-sm font-medium transition', sizeId === o.id ? 'bg-ink text-paper' : 'text-ink-2 hover:bg-surface')}
                  >
                    {o.name}
                    {o.price > 0 && <span className={cn('block text-[11px]', sizeId === o.id ? 'text-white/60' : 'text-ink-4')}>+{money(o.price)}</span>}
                  </button>
                ))}
              </div>
            </section>
          )}

          {p.options.extra.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-3 text-base font-semibold">{t("Qo'shimcha ingredientlar")}</h2>
              <div className="space-y-2">
                {p.options.extra.map((o) => (
                  <OptionRow key={o.id} o={o} type="checkbox" selected={extras.includes(o.id)} onClick={() => setExtras((x) => (x.includes(o.id) ? x.filter((i) => i !== o.id) : [...x, o.id]))} />
                ))}
              </div>
            </section>
          )}

          {p.options.sauce.length > 0 && (
            <section className="mt-6">
              <h2 className="mb-3 text-base font-semibold">{t('Sous')}</h2>
              <div className="space-y-2" role="radiogroup" aria-label={t('Sous')}>
                {p.options.sauce.map((o) => (
                  <OptionRow key={o.id} o={o} type="radio" selected={sauceId === o.id} onClick={() => setSauceId(sauceId === o.id && !o.is_default ? null : o.id)} />
                ))}
              </div>
            </section>
          )}

          {/* add to cart bar: sticky on mobile, inline on desktop */}
          <div className="glass fixed inset-x-3 bottom-[var(--tabbar-gap)] z-[650] rounded-[30px] p-2 md:static md:mt-8 md:rounded-3xl md:bg-card md:p-4 md:shadow-card md:backdrop-blur-none">
            <div className="mx-auto flex max-w-7xl items-center gap-2.5">
              <QtyStepper value={qty} onChange={(v) => setQty(Math.max(1, v))} />
              <button className="btn-primary min-w-0 flex-1 gap-1.5 rounded-full px-4 py-3.5 text-[14px] min-[400px]:text-[15px] md:rounded-2xl" disabled={!p.is_available} onClick={addToCart}>
                <Icon name="cart" size={20} className="hidden shrink-0 min-[400px]:block" />
                {p.is_available ? (
                  <>
                    <span className="truncate">{t('Savatchaga')}</span>
                    <span className="ml-auto whitespace-nowrap tabular-nums">{money(unitPrice * qty)}</span>
                  </>
                ) : (
                  t('Hozircha mavjud emas')
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {p.related.length > 0 && (
        <section className="container-x mt-14">
          <h2 className="section-title mb-4">{t('Bu bilan birga olishadi')}</h2>
          <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2">
            {p.related.map((r) => (
              <div key={r.id} className="w-60 shrink-0">
                <ProductCard product={r} vertical />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
