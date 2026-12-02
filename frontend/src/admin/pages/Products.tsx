import { useState, type FormEvent } from 'react';
import Icon from '../../components/Icon';
import { ErrorState, Field, FoodImage, Sheet, Skeleton, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn, money } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import { toast } from '../../store';
import { ImageInput, PageHeader, td, th, Toggle } from '../ui';

interface AdminCategory { id: number; name: string; icon: string | null }
interface Opt { id?: number; type: 'size' | 'extra' | 'sauce'; name: string; price: number; is_default: boolean }
interface AdminProduct {
  id: number;
  category_id: number;
  category_name?: string;
  name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  ingredients: string[];
  price: number;
  old_price: number | null;
  image: string | null;
  weight: string | null;
  calories: number | null;
  rating: number;
  is_popular: boolean;
  is_new: boolean;
  is_available: boolean;
  is_active: boolean;
  sort_order: number;
  options?: Opt[];
}

const OPT_LABEL = { size: 'Hajmlar', extra: "Qo'shimcha ingredientlar", sauce: 'Souslar' } as const;

function ProductForm({ product, categories, onSaved }: { product: AdminProduct | null; categories: AdminCategory[]; onSaved: () => void }) {
  const [f, setF] = useState(() => ({
    category_id: product?.category_id ?? categories[0]?.id ?? 0,
    name: product?.name ?? '',
    short_description: product?.short_description ?? '',
    description: product?.description ?? '',
    ingredients: (product?.ingredients ?? []).join(', '),
    price: product?.price ?? 0,
    old_price: product?.old_price ?? '',
    image: product?.image ?? '',
    weight: product?.weight ?? '',
    calories: product?.calories ?? '',
    sort_order: product?.sort_order ?? 0,
    is_popular: product?.is_popular ?? false,
    is_new: product?.is_new ?? false,
    is_available: product?.is_available ?? true,
    is_active: product?.is_active ?? true,
  }));
  const [opts, setOpts] = useState<Opt[]>(product?.options ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const up = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const body = {
      ...f,
      price: Number(f.price),
      old_price: f.old_price === '' ? null : Number(f.old_price),
      calories: f.calories === '' ? null : Number(f.calories),
      sort_order: Number(f.sort_order),
      image: f.image || null,
      weight: f.weight || null,
      ingredients: f.ingredients.split(',').map((s) => s.trim()).filter(Boolean),
      options: opts.filter((o) => o.name.trim()).map((o) => ({ ...o, price: Number(o.price) })),
    };
    try {
      if (product) await api.put(`/admin/products/${product.id}`, body);
      else await api.post('/admin/products', body);
      toast('Mahsulot saqlandi', 'success');
      onSaved();
    } catch (err) {
      setErrors((err as ApiError).errors);
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 p-5">
      <ImageInput value={f.image} onChange={(v) => up('image', v)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Nomi *" error={errors.name}><input className="input" value={f.name} onChange={(e) => up('name', e.target.value)} required maxLength={150} /></Field>
        <Field label="Kategoriya *" error={errors.category_id}>
          <select className="input" value={f.category_id} onChange={(e) => up('category_id', Number(e.target.value))}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </select>
        </Field>
        <Field label="Narxi (so'm) *" error={errors.price}><input className="input" type="number" min={0} step={500} value={f.price} onChange={(e) => up('price', Number(e.target.value))} required /></Field>
        <Field label="Eski narx (chegirma uchun)" error={errors.old_price} hint="Narxdan katta bo'lsa, chegirma ko'rsatiladi"><input className="input" type="number" min={0} step={500} value={f.old_price} onChange={(e) => up('old_price', e.target.value as unknown as number)} /></Field>
        <Field label="Qisqa tavsif" error={errors.short_description}><input className="input" value={f.short_description} onChange={(e) => up('short_description', e.target.value)} maxLength={255} /></Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="Og'irlik"><input className="input" value={f.weight} onChange={(e) => up('weight', e.target.value)} placeholder="350 g" maxLength={50} /></Field>
          <Field label="Kkal"><input className="input" type="number" min={0} value={f.calories} onChange={(e) => up('calories', e.target.value as unknown as number)} /></Field>
          <Field label="Tartib"><input className="input" type="number" value={f.sort_order} onChange={(e) => up('sort_order', Number(e.target.value))} /></Field>
        </div>
      </div>
      <Field label="To'liq tavsif" error={errors.description}><textarea className="input min-h-[90px]" value={f.description} onChange={(e) => up('description', e.target.value)} maxLength={5000} /></Field>
      <Field label="Tarkibi (vergul bilan)" hint="Masalan: Mol go'shti, Cheddar, Pomidor"><input className="input" value={f.ingredients} onChange={(e) => up('ingredients', e.target.value)} /></Field>
      <div className="flex flex-wrap gap-x-6 gap-y-3 rounded-2xl bg-surface p-4">
        <Toggle checked={f.is_available} onChange={(v) => up('is_available', v)} label="Sotuvda bor" />
        <Toggle checked={f.is_active} onChange={(v) => up('is_active', v)} label="Menyuda ko'rinadi" />
        <Toggle checked={f.is_popular} onChange={(v) => up('is_popular', v)} label="Mashhur" />
        <Toggle checked={f.is_new} onChange={(v) => up('is_new', v)} label="Yangi" />
      </div>

      {(['size', 'extra', 'sauce'] as const).map((type) => (
        <div key={type}>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{OPT_LABEL[type]}</h3>
            <button type="button" className="btn-soft btn-sm" onClick={() => setOpts([...opts, { type, name: '', price: 0, is_default: false }])}><Icon name="plus" size={14} /> Qo'shish</button>
          </div>
          <div className="space-y-2">
            {opts.map((o, i) =>
              o.type !== type ? null : (
                <div key={i} className="flex items-center gap-2">
                  <input className="input flex-1 py-2" placeholder="Nomi" value={o.name} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} maxLength={100} />
                  <input className="input w-32 py-2" type="number" step={500} placeholder="+narx" value={o.price} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? { ...x, price: Number(e.target.value) } : x)))} />
                  {type !== 'extra' && (
                    <label className="flex items-center gap-1 text-xs text-ink-3" title="Standart tanlov">
                      <input type="radio" name={`def-${type}`} checked={o.is_default} onChange={() => setOpts(opts.map((x, j) => (x.type === type ? { ...x, is_default: j === i } : x)))} /> Std
                    </label>
                  )}
                  <button type="button" className="btn-icon h-9 w-9 text-ink-4 hover:bg-surface hover:text-brand-600" onClick={() => setOpts(opts.filter((_, j) => j !== i))} aria-label="O'chirish"><Icon name="trash" size={16} /></button>
                </div>
              )
            )}
            {!opts.some((o) => o.type === type) && <p className="text-xs text-ink-4">Yo'q</p>}
          </div>
        </div>
      ))}

      <div className="sticky bottom-0 -mx-5 -mb-5 border-t border-line/5 bg-card p-4">
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Saqlash</button>
      </div>
    </form>
  );
}

function PriceCell({ p, onSaved }: { p: AdminProduct; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState(p.price);
  if (!editing) {
    return <button className="group inline-flex items-center gap-1 font-semibold tabular-nums" onClick={() => setEditing(true)} title="Narxni o'zgartirish">{money(p.price)} <Icon name="edit" size={12} className="text-ink-4 opacity-0 group-hover:opacity-100" /></button>;
  }
  const save = async () => {
    try {
      await api.put(`/admin/products/${p.id}`, { price: Number(v) });
      toast('Narx yangilandi', 'success');
      onSaved();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
    setEditing(false);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(); }} className="flex gap-1">
      <input autoFocus className="input w-28 py-1.5" type="number" step={500} value={v} onChange={(e) => setV(Number(e.target.value))} onBlur={save} />
    </form>
  );
}

export default function Products() {
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState('');
  const cats = useFetch<AdminCategory[]>('/admin/categories');
  const { data, error, loading, reload } = useFetch<AdminProduct[]>(`/admin/products?category_id=${cat}&q=${encodeURIComponent(q)}`);
  const [editing, setEditing] = useState<AdminProduct | 'new' | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);

  const openEdit = async (p: AdminProduct) => {
    setLoadingEdit(true);
    try {
      setEditing(await api.get<AdminProduct>(`/admin/products/${p.id}`));
    } catch (e) {
      toast((e as ApiError).message, 'error');
    } finally {
      setLoadingEdit(false);
    }
  };
  const toggle = async (p: AdminProduct, key: 'is_available' | 'is_active') => {
    try {
      await api.put(`/admin/products/${p.id}`, { [key]: !p[key] });
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };
  const remove = async (p: AdminProduct) => {
    if (!confirm(`"${p.name}" o'chirilsinmi? Eski buyurtmalardagi yozuvlar saqlanib qoladi.`)) return;
    try {
      await api.del(`/admin/products/${p.id}`);
      toast("O'chirildi");
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };

  return (
    <div>
      <PageHeader title="Mahsulotlar" subtitle={data ? `${data.length} ta mahsulot` : undefined} actions={<button className="btn-primary" onClick={() => setEditing('new')} disabled={!cats.data?.length}><Icon name="plus" size={16} /> Yangi mahsulot</button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative w-full sm:w-auto">
          <Icon name="search" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
          <input className="input w-full bg-card sm:w-60 py-2.5 pl-10 shadow-card" placeholder="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input w-full bg-card py-2.5 shadow-card sm:w-auto" value={cat} onChange={(e) => setCat(Number(e.target.value))}>
          <option value={0}>Barcha kategoriyalar</option>
          {cats.data?.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
        {loadingEdit && <Spinner className="self-center text-ink-3" />}
      </div>

      {error && !data ? <ErrorState message={error.message} onRetry={reload} /> : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-surface/60"><tr><th className={th}>Mahsulot</th><th className={th}>Kategoriya</th><th className={th}>Narx</th><th className={th}>Sotuvda</th><th className={th}>Menyuda</th><th className={th}></th></tr></thead>
              <tbody className="divide-y divide-line/5">
                {loading && !data
                  ? Array.from({ length: 6 }, (_, i) => <tr key={i}><td colSpan={6} className="p-3"><Skeleton className="h-10" /></td></tr>)
                  : data?.map((p) => (
                      <tr key={p.id} className={cn(!p.is_active && 'opacity-60')}>
                        <td className={td}>
                          <div className="flex items-center gap-3">
                            <FoodImage src={p.image} alt="" width={120} className="h-12 w-12 shrink-0 rounded-xl" />
                            <div>
                              <div className="font-medium">{p.name}</div>
                              <div className="flex gap-1 pt-0.5">
                                {p.is_popular && <span className="badge bg-amber-50 text-amber-800 ring-amber-200">Mashhur</span>}
                                {p.is_new && <span className="badge bg-ink text-paper ring-ink">Yangi</span>}
                                {p.old_price && <span className="badge bg-brand-50 text-brand-700 ring-brand-200">Chegirma</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className={cn(td, 'text-ink-3')}>{p.category_name}</td>
                        <td className={td}><PriceCell p={p} onSaved={reload} /></td>
                        <td className={td}><Toggle checked={p.is_available} onChange={() => toggle(p, 'is_available')} /></td>
                        <td className={td}><Toggle checked={p.is_active} onChange={() => toggle(p, 'is_active')} /></td>
                        <td className={cn(td, 'text-right')}>
                          <div className="flex justify-end gap-1">
                            <button className="btn-icon h-9 w-9 hover:bg-surface" onClick={() => openEdit(p)} aria-label="Tahrirlash"><Icon name="edit" size={16} /></button>
                            <button className="btn-icon h-9 w-9 text-ink-4 hover:bg-surface hover:text-brand-600" onClick={() => remove(p)} aria-label="O'chirish"><Icon name="trash" size={16} /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Yangi mahsulot' : 'Mahsulotni tahrirlash'} wide>
        {editing && cats.data && (
          <ProductForm product={editing === 'new' ? null : editing} categories={cats.data} onSaved={() => { setEditing(null); reload(); }} />
        )}
      </Sheet>
    </div>
  );
}
