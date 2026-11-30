import { useState, type FormEvent } from 'react';
import { AddressPickerBody } from '../../components/AddressPicker';
import Icon from '../../components/Icon';
import { ErrorState, Field, Sheet, Skeleton, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/format';
import { CITIES } from '../../lib/prefs';
import { useFetch } from '../../lib/useFetch';
import { toast, useConfig } from '../../store';
import { PageHeader, Toggle } from '../ui';

interface AdminBranch { id: number; name: string; city: string; address: string; phone: string; lat: number; lng: number; is_active: boolean; sort_order: number }

const cityName = (id: string) => CITIES.find((c) => c.id === id)?.name.uz ?? id;

function BranchForm({ branch, onSaved }: { branch: AdminBranch | null; onSaved: () => void }) {
  const [f, setF] = useState({
    name: branch?.name ?? 'Appetit',
    city: branch?.city ?? 'tashkent',
    address: branch?.address ?? '',
    phone: branch?.phone ?? '',
    lat: branch?.lat ?? null as number | null,
    lng: branch?.lng ?? null as number | null,
    is_active: branch?.is_active ?? true,
    sort_order: branch?.sort_order ?? 0,
  });
  const [picking, setPicking] = useState(!branch);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const city = CITIES.find((c) => c.id === f.city);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (f.lat === null || f.lng === null) {
      toast('Xaritadan filial joyini belgilang', 'error');
      setPicking(true);
      return;
    }
    setBusy(true);
    try {
      if (branch) await api.put(`/admin/branches/${branch.id}`, f);
      else await api.post('/admin/branches', f);
      toast('Saqlandi', 'success');
      void useConfig.getState().load();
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
      <Field label="Nomi *" error={errors.name}>
        <input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={100} required />
      </Field>
      <Field label="Shahar *" error={errors.city}>
        <select className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })}>
          {CITIES.map((c) => (
            <option key={c.id} value={c.id}>{c.name.uz}</option>
          ))}
        </select>
      </Field>
      <div>
        <span className="label">Joylashuv *</span>
        {picking ? (
          <div className="overflow-hidden rounded-2xl ring-1 ring-line/10">
            <AddressPickerBody
              key={f.city}
              pinOnly
              initial={f.lat !== null && f.lng !== null ? { address: f.address, lat: f.lat, lng: f.lng } : { address: '', lat: city?.lat ?? 41.3111, lng: city?.lng ?? 69.2797 }}
              onConfirm={(a) => {
                setF({ ...f, address: a.address, lat: a.lat ?? null, lng: a.lng ?? null });
                setPicking(false);
              }}
            />
          </div>
        ) : (
          <button type="button" onClick={() => setPicking(true)} className="flex w-full items-center gap-3 rounded-2xl bg-surface p-4 text-left text-sm">
            <Icon name="pin" size={18} className="text-brand-600" />
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{f.address || '—'}</span>
              <span className="text-xs text-ink-3">{f.lat?.toFixed(5)}, {f.lng?.toFixed(5)}</span>
            </span>
            <span className="text-xs font-semibold text-brand-600">O'zgartirish</span>
          </button>
        )}
      </div>
      <Field label="Manzil (mijozga ko'rinadi) *" error={errors.address}>
        <input className="input" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} maxLength={255} required />
      </Field>
      <Field label="Telefon" error={errors.phone}>
        <input className="input" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} maxLength={20} placeholder="+998 ..." />
      </Field>
      <Field label="Tartib raqami" hint="Kichik raqam — ro'yxatda oldinroq">
        <input className="input" type="number" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: Number(e.target.value) })} />
      </Field>
      <Toggle checked={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} label="Faol (buyurtma qabul qiladi)" />
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Saqlash</button>
    </form>
  );
}

export default function Branches() {
  const { data, error, reload } = useFetch<AdminBranch[]>('/admin/branches');
  const [editing, setEditing] = useState<AdminBranch | 'new' | null>(null);
  const remove = async (b: AdminBranch) => {
    if (!confirm(`"${b.name}" filiali o'chirilsinmi? Eski buyurtmalarda filial nomi saqlanib qoladi.`)) return;
    try {
      await api.del(`/admin/branches/${b.id}`);
      void useConfig.getState().load();
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  return (
    <div>
      <PageHeader
        title="Filiallar"
        subtitle="Yetkazib berish masofasi va narxi mijozga eng yaqin faol filialdan hisoblanadi. Olib ketishda mijoz filialni o'zi tanlaydi."
        actions={<button className="btn-primary" onClick={() => setEditing('new')}><Icon name="plus" size={16} /> Yangi filial</button>}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {!data
          ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-32 rounded-3xl" />)
          : data.map((b) => (
              <div key={b.id} className={cn('card flex items-start gap-4 p-4', !b.is_active && 'opacity-60')}>
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Icon name="store" size={22} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{b.name}</div>
                  <div className="text-sm text-ink-2">{b.address}</div>
                  <div className="mt-1 text-xs text-ink-3">
                    {cityName(b.city)}{b.phone && ` · ${b.phone}`}{!b.is_active && ' · o\'chirilgan'}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button className="btn-icon h-8 w-8 hover:bg-surface" onClick={() => setEditing(b)} aria-label="Tahrirlash"><Icon name="edit" size={15} /></button>
                  <button className="btn-icon h-8 w-8 text-ink-4 hover:bg-surface hover:text-brand-600" onClick={() => remove(b)} aria-label="O'chirish"><Icon name="trash" size={15} /></button>
                </div>
              </div>
            ))}
      </div>
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Yangi filial' : 'Filial'}>
        {editing && <BranchForm branch={editing === 'new' ? null : editing} onSaved={() => { setEditing(null); reload(); }} />}
      </Sheet>
    </div>
  );
}
