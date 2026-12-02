import { useState, type FormEvent } from 'react';
import Icon from '../../components/Icon';
import { ErrorState, Field, FoodImage, Sheet, Skeleton, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn, dateTime, money } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import { toast } from '../../store';
import { ImageInput, PageHeader, td, th, Toggle } from '../ui';

interface Banner { id: number; title: string; subtitle: string | null; badge: string | null; image: string | null; link: string | null; bg_color: string; sort_order: number; is_active: boolean; starts_at: string | null; ends_at: string | null }
interface Promo { id: number; code: string; description: string | null; type: 'percent' | 'fixed' | 'free_delivery'; value: number; min_order: number; max_discount: number | null; usage_limit: number | null; per_user_limit: number | null; used_count: number; starts_at: string | null; ends_at: string | null; is_active: boolean }

const toLocal = (s: string | null) => (s ? s.slice(0, 16).replace(' ', 'T') : '');
const fromLocal = (s: string) => (s ? s.replace('T', ' ') : null);

function BannerForm({ b, onSaved }: { b: Banner | null; onSaved: () => void }) {
  const [f, setF] = useState({
    title: b?.title ?? '', subtitle: b?.subtitle ?? '', badge: b?.badge ?? '', image: b?.image ?? '', link: b?.link ?? '/menu',
    bg_color: b?.bg_color ?? '#111111', sort_order: b?.sort_order ?? 0, is_active: b?.is_active ?? true, starts_at: toLocal(b?.starts_at ?? null), ends_at: toLocal(b?.ends_at ?? null),
  });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body = { ...f, subtitle: f.subtitle || null, badge: f.badge || null, image: f.image || null, link: f.link || null, starts_at: fromLocal(f.starts_at), ends_at: fromLocal(f.ends_at) };
    try {
      if (b) await api.put(`/admin/banners/${b.id}`, body);
      else await api.post('/admin/banners', body);
      toast('Aksiya saqlandi', 'success');
      onSaved();
    } catch (err) {
      setErrors((err as ApiError).errors);
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <ImageInput value={f.image} onChange={(v) => setF({ ...f, image: v })} />
      <Field label="Sarlavha *" error={errors.title}><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={150} required /></Field>
      <Field label="Matn"><input className="input" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} maxLength={255} /></Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Belgi"><input className="input" value={f.badge} onChange={(e) => setF({ ...f, badge: e.target.value })} placeholder="-20%" maxLength={50} /></Field>
        <Field label="Fon rangi" error={errors.bg_color}><input className="input h-[46px] p-1" type="color" value={f.bg_color} onChange={(e) => setF({ ...f, bg_color: e.target.value })} /></Field>
        <Field label="Tartib"><input className="input" type="number" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: Number(e.target.value) })} /></Field>
      </div>
      <Field label="Havola" error={errors.link} hint="Masalan: /menu?category=combo yoki /product/burger-kombo"><input className="input" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} maxLength={255} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Boshlanish"><input className="input" type="datetime-local" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></Field>
        <Field label="Tugash"><input className="input" type="datetime-local" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></Field>
      </div>
      <Toggle checked={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} label="Faol" />
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Saqlash</button>
    </form>
  );
}

function PromoForm({ p, onSaved }: { p: Promo | null; onSaved: () => void }) {
  const [f, setF] = useState({
    code: p?.code ?? '', description: p?.description ?? '', type: p?.type ?? 'percent', value: p?.value ?? 10, min_order: p?.min_order ?? 0,
    max_discount: p?.max_discount ?? '', usage_limit: p?.usage_limit ?? '', per_user_limit: p?.per_user_limit ?? '', starts_at: toLocal(p?.starts_at ?? null), ends_at: toLocal(p?.ends_at ?? null), is_active: p?.is_active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const n = (v: unknown) => (v === '' || v === null ? null : Number(v));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const body = { ...f, code: f.code.toUpperCase(), description: f.description || null, value: Number(f.value), min_order: Number(f.min_order), max_discount: n(f.max_discount), usage_limit: n(f.usage_limit), per_user_limit: n(f.per_user_limit), starts_at: fromLocal(f.starts_at), ends_at: fromLocal(f.ends_at) };
    try {
      if (p) await api.put(`/admin/promo-codes/${p.id}`, body);
      else await api.post('/admin/promo-codes', body);
      toast('Promo-kod saqlandi', 'success');
      onSaved();
    } catch (err) {
      setErrors((err as ApiError).errors);
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Kod *" error={errors.code}><input className="input uppercase" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} maxLength={40} required /></Field>
        <Field label="Turi">
          <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as Promo['type'] })}>
            <option value="percent">Foiz chegirma</option>
            <option value="fixed">Qat'iy summa</option>
            <option value="free_delivery">Bepul yetkazish</option>
          </select>
        </Field>
      </div>
      <Field label="Tavsif (mijozga ko'rinadi)"><input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={255} /></Field>
      <div className="grid grid-cols-3 gap-3">
        {f.type !== 'free_delivery' && <Field label={f.type === 'percent' ? 'Foiz' : "Summa (so'm)"} error={errors.value}><input className="input" type="number" min={0} value={f.value} onChange={(e) => setF({ ...f, value: Number(e.target.value) })} /></Field>}
        <Field label="Min. buyurtma"><input className="input" type="number" min={0} step={1000} value={f.min_order} onChange={(e) => setF({ ...f, min_order: Number(e.target.value) })} /></Field>
        {f.type === 'percent' && <Field label="Maks. chegirma"><input className="input" type="number" min={0} step={1000} value={f.max_discount} onChange={(e) => setF({ ...f, max_discount: e.target.value as unknown as number })} /></Field>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Umumiy limit" hint="Bo'sh — cheksiz"><input className="input" type="number" min={1} value={f.usage_limit} onChange={(e) => setF({ ...f, usage_limit: e.target.value as unknown as number })} /></Field>
        <Field label="Har mijozga" hint="Bo'sh — cheksiz"><input className="input" type="number" min={1} value={f.per_user_limit} onChange={(e) => setF({ ...f, per_user_limit: e.target.value as unknown as number })} /></Field>
        <Field label="Boshlanish"><input className="input" type="datetime-local" value={f.starts_at} onChange={(e) => setF({ ...f, starts_at: e.target.value })} /></Field>
        <Field label="Tugash"><input className="input" type="datetime-local" value={f.ends_at} onChange={(e) => setF({ ...f, ends_at: e.target.value })} /></Field>
      </div>
      <Toggle checked={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} label="Faol" />
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Saqlash</button>
    </form>
  );
}

export default function Marketing() {
  const [tab, setTab] = useState<'banners' | 'promos'>('banners');
  const banners = useFetch<Banner[]>('/admin/banners');
  const promos = useFetch<Promo[]>('/admin/promo-codes');
  const [editB, setEditB] = useState<Banner | 'new' | null>(null);
  const [editP, setEditP] = useState<Promo | 'new' | null>(null);

  const del = async (url: string, reload: () => void) => {
    if (!confirm("O'chirilsinmi?")) return;
    try {
      await api.del(url);
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };

  return (
    <div>
      <PageHeader
        title="Aksiyalar va promo-kodlar"
        actions={<button className="btn-primary" onClick={() => (tab === 'banners' ? setEditB('new') : setEditP('new'))}><Icon name="plus" size={16} /> {tab === 'banners' ? 'Yangi aksiya' : 'Yangi promo-kod'}</button>}
      />
      <div className="mb-4 flex gap-2">
        {(['banners', 'promos'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={cn('chip py-2', tab === t ? 'bg-ink text-paper' : 'bg-card shadow-card')}>{t === 'banners' ? 'Aksiya bannerlari' : 'Promo-kodlar'}</button>
        ))}
      </div>

      {tab === 'banners' ? (
        banners.error && !banners.data ? <ErrorState message={banners.error.message} onRetry={banners.reload} /> : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {!banners.data ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-48 rounded-3xl" />) : banners.data.map((b) => (
              <div key={b.id} className={cn('card overflow-hidden', !b.is_active && 'opacity-60')}>
                <div className="relative flex h-32 items-end p-4 text-white" style={{ backgroundColor: b.bg_color }}>
                  {/* FoodImage sets its own `relative`, so it gets an absolutely positioned wrapper */}
                  <div className="absolute inset-y-0 right-0 w-1/2">
                    <FoodImage src={b.image} alt="" width={400} className="h-full w-full opacity-80" />
                    <div className="absolute inset-0" style={{ background: `linear-gradient(to right, ${b.bg_color}, transparent 60%)` }} />
                  </div>
                  <div className="relative max-w-[60%] text-sm font-semibold leading-tight">
                    {b.title.split(/(\[[^\]]+\])/).map((part, i) => (part.startsWith('[') && part.endsWith(']') ? <span key={i} className="text-amber-300">{part.slice(1, -1)}</span> : part))}
                  </div>
                </div>
                <div className="flex items-center gap-2 p-3 text-xs text-ink-3">
                  <span className="flex-1 truncate">{b.link}{b.ends_at && ` · ${dateTime(b.ends_at)} gacha`}</span>
                  <button className="btn-icon h-8 w-8 hover:bg-surface" onClick={() => setEditB(b)} aria-label="Tahrirlash"><Icon name="edit" size={15} /></button>
                  <button className="btn-icon h-8 w-8 hover:bg-surface hover:text-brand-600" onClick={() => del(`/admin/banners/${b.id}`, banners.reload)} aria-label="O'chirish"><Icon name="trash" size={15} /></button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : promos.error && !promos.data ? <ErrorState message={promos.error.message} onRetry={promos.reload} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-surface/60"><tr><th className={th}>Kod</th><th className={th}>Chegirma</th><th className={th}>Shart</th><th className={th}>Ishlatilgan</th><th className={th}>Holat</th><th className={th}></th></tr></thead>
            <tbody className="divide-y divide-line/5">
              {promos.data?.map((p) => (
                <tr key={p.id}>
                  <td className={td}><div className="font-mono font-semibold">{p.code}</div><div className="text-xs text-ink-3">{p.description}</div></td>
                  <td className={td}>{p.type === 'percent' ? `${p.value}%${p.max_discount ? ` (maks. ${money(p.max_discount)})` : ''}` : p.type === 'fixed' ? money(p.value) : 'Bepul yetkazish'}</td>
                  <td className={cn(td, 'text-xs text-ink-3')}>{p.min_order ? `${money(p.min_order)} dan` : '—'}{p.per_user_limit && ` · ${p.per_user_limit}/mijoz`}</td>
                  <td className={cn(td, 'tabular-nums')}>{p.used_count}{p.usage_limit && ` / ${p.usage_limit}`}</td>
                  <td className={td}><span className={cn('badge', p.is_active ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-surface text-ink-3 ring-line/10')}>{p.is_active ? 'Faol' : "O'chiq"}</span></td>
                  <td className={cn(td, 'text-right')}>
                    <button className="btn-icon h-8 w-8 hover:bg-surface" onClick={() => setEditP(p)} aria-label="Tahrirlash"><Icon name="edit" size={15} /></button>
                    <button className="btn-icon h-8 w-8 hover:bg-surface hover:text-brand-600" onClick={() => del(`/admin/promo-codes/${p.id}`, promos.reload)} aria-label="O'chirish"><Icon name="trash" size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Sheet open={!!editB} onClose={() => setEditB(null)} title="Aksiya">
        {editB && <BannerForm b={editB === 'new' ? null : editB} onSaved={() => { setEditB(null); banners.reload(); }} />}
      </Sheet>
      <Sheet open={!!editP} onClose={() => setEditP(null)} title="Promo-kod">
        {editP && <PromoForm p={editP === 'new' ? null : editP} onSaved={() => { setEditP(null); promos.reload(); }} />}
      </Sheet>
    </div>
  );
}
