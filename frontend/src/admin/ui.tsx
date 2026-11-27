import { useState, type ReactNode } from 'react';
import { cn } from '../lib/format';
import { api, ApiError } from '../lib/api';
import { toast } from '../store';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-3">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-3 text-sm">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="relative h-6 w-11 shrink-0 rounded-full bg-surface-2 transition after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-emerald-500 peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-ink" />
      {label && <span>{label}</span>}
    </label>
  );
}

/** Image input: upload to server or paste a URL */
export function ImageInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) return toast('Rasm 5 MB dan oshmasin', 'error');
    const fd = new FormData();
    fd.append('file', file);
    setBusy(true);
    try {
      const r = await api.post<{ url: string }>('/admin/upload', fd);
      onChange(r.url);
      toast('Rasm yuklandi', 'success');
    } catch (e) {
      toast((e as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const preview = value ? (value.startsWith('http') || value.startsWith('/') ? value : `/${value}`) : null;
  return (
    <div className="flex gap-3">
      <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-surface">
        {preview ? <img src={preview} alt="" className="h-full w-full object-cover" onError={(e) => ((e.target as HTMLImageElement).style.opacity = '0.2')} /> : <Icon name="image" size={28} className="text-ink-4" />}
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <label className={cn('btn-soft btn-sm w-fit cursor-pointer', busy && 'pointer-events-none opacity-60')}>
          {busy ? <Spinner /> : <Icon name="download" size={14} className="rotate-180" />} Rasm yuklash
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
        <input className="input py-2 text-xs" value={value} onChange={(e) => onChange(e.target.value)} placeholder="yoki https://... havola" />
        <span className="text-[11px] text-ink-4">JPG, PNG, WEBP · maks. 5 MB · avtomatik 1600px gacha kichraytiriladi</span>
      </div>
    </div>
  );
}

export function Pagination({ page, total, perPage, onChange }: { page: number; total: number; perPage: number; onChange: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-ink-3">
      <span>Jami: {total}</span>
      <div className="flex items-center gap-2">
        <button className="btn-ghost btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>Oldingi</button>
        <span>{page} / {pages}</span>
        <button className="btn-ghost btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>Keyingi</button>
      </div>
    </div>
  );
}

export const th = 'px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-ink-3';
export const td = 'px-4 py-3 align-middle';
