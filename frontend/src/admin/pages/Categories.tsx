import { useState, type FormEvent } from 'react';
import Icon from '../../components/Icon';
import { ErrorState, Field, Sheet, Skeleton, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn } from '../../lib/format';
import { useFetch } from '../../lib/useFetch';
import { toast } from '../../store';
import { PageHeader, Toggle } from '../ui';

interface Cat { id: number; name: string; slug: string; icon: string | null; sort_order: number; is_active: boolean; products_count: number }

function CategoryForm({ cat, onSaved }: { cat: Cat | null; onSaved: () => void }) {
  const [f, setF] = useState({ name: cat?.name ?? '', icon: cat?.icon ?? '🍔', sort_order: cat?.sort_order ?? 0, is_active: cat?.is_active ?? true });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (cat) await api.put(`/admin/categories/${cat.id}`, f);
      else await api.post('/admin/categories', f);
      toast('Saqlandi', 'success');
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
      <div className="grid grid-cols-[90px_1fr] gap-3">
        <Field label="Ikonka"><input className="input text-center text-xl" value={f.icon} onChange={(e) => setF({ ...f, icon: e.target.value })} maxLength={8} /></Field>
        <Field label="Nomi *" error={errors.name}><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={100} required /></Field>
      </div>
      <Field label="Tartib raqami" hint="Kichik raqam — oldinroq"><input className="input" type="number" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: Number(e.target.value) })} /></Field>
      <Toggle checked={f.is_active} onChange={(v) => setF({ ...f, is_active: v })} label="Saytda ko'rinadi" />
      <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Saqlash</button>
    </form>
  );
}

export default function Categories() {
  const { data, error, reload } = useFetch<Cat[]>('/admin/categories');
  const [editing, setEditing] = useState<Cat | 'new' | null>(null);
  const remove = async (c: Cat) => {
    if (!confirm(`"${c.name}" kategoriyasi o'chirilsinmi?`)) return;
    try {
      await api.del(`/admin/categories/${c.id}`);
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  return (
    <div>
      <PageHeader title="Kategoriyalar" actions={<button className="btn-primary" onClick={() => setEditing('new')}><Icon name="plus" size={16} /> Yangi kategoriya</button>} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {!data
          ? Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28 rounded-3xl" />)
          : data.map((c) => (
              <div key={c.id} className={cn('card flex items-center gap-4 p-4', !c.is_active && 'opacity-60')}>
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-surface text-3xl">{c.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{c.name}</div>
                  <div className="text-xs text-ink-3">{c.products_count} mahsulot · #{c.sort_order}</div>
                </div>
                <div className="flex flex-col gap-1">
                  <button className="btn-icon h-8 w-8 hover:bg-surface" onClick={() => setEditing(c)} aria-label="Tahrirlash"><Icon name="edit" size={15} /></button>
                  <button className="btn-icon h-8 w-8 text-ink-4 hover:bg-surface hover:text-brand-600" onClick={() => remove(c)} aria-label="O'chirish"><Icon name="trash" size={15} /></button>
                </div>
              </div>
            ))}
      </div>
      <Sheet open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Yangi kategoriya' : 'Kategoriya'}>
        {editing && <CategoryForm cat={editing === 'new' ? null : editing} onSaved={() => { setEditing(null); reload(); }} />}
      </Sheet>
    </div>
  );
}
