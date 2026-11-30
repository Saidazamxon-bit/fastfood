import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Icon from '../../components/Icon';
import { EmptyState, ErrorState, Sheet, Skeleton, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn, dateTime, formatPhone, money, PAYMENT_LABEL, PAYMENT_STATUS_LABEL, STATUS_LABEL, STATUS_TONE } from '../../lib/format';
import type { Order, OrderStatus, Paginated, PaymentMethod } from '../../lib/types';
import { useFetch } from '../../lib/useFetch';
import { toast } from '../../store';
import { PageHeader, Pagination, td, th } from '../ui';

interface OrderRow {
  id: number;
  code: string;
  customer_name: string;
  customer_phone: string;
  order_type: 'delivery' | 'pickup';
  address: string | null;
  total: number;
  items_count: number;
  payment_method: PaymentMethod;
  payment_status: string;
  status: OrderStatus;
  status_label: string;
  allowed_statuses: OrderStatus[];
  created_at: string;
}

const FILTERS: { v: string; label: string }[] = [
  { v: 'active', label: 'Faol' },
  { v: 'new', label: 'Yangi' },
  { v: 'preparing', label: 'Tayyorlanmoqda' },
  { v: 'handed_to_courier', label: 'Kuryerda' },
  { v: 'on_the_way', label: "Yo'lda" },
  { v: 'delivered', label: 'Yetkazildi' },
  { v: 'cancelled', label: 'Bekor' },
  { v: '', label: 'Barchasi' },
];

const NEXT_LABEL: Partial<Record<OrderStatus, string>> = {
  preparing: 'Tayyorlashni boshlash',
  handed_to_courier: 'Kuryerga berish',
  on_the_way: "Yo'lga chiqdi",
  delivered: 'Yetkazildi',
};

export function OrderDetail({ id, onChanged, onClose }: { id: number; onChanged: () => void; onClose: () => void }) {
  const { data: o, error, setData } = useFetch<Order>(`/admin/orders/${id}`);
  const [busy, setBusy] = useState<string | null>(null);

  const change = async (status: OrderStatus) => {
    let note: string | undefined;
    if (status === 'cancelled') {
      const r = prompt('Bekor qilish sababi:');
      if (r === null) return;
      note = r || undefined;
    }
    setBusy(status);
    try {
      setData(await api.patch<Order>(`/admin/orders/${id}/status`, { status, note }));
      toast(`Holat: ${STATUS_LABEL[status]}`, 'success');
      onChanged();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    } finally {
      setBusy(null);
    }
  };

  if (error) return <div className="p-5 text-sm text-brand-700">{error.message}</div>;
  if (!o) return <div className="space-y-3 p-5"><Skeleton className="h-20" /><Skeleton className="h-40" /></div>;

  const forward = o.allowed_statuses?.filter((s) => s !== 'cancelled') ?? [];
  return (
    <div className="space-y-5 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn('badge', STATUS_TONE[o.status])}>{STATUS_LABEL[o.status]}</span>
        <span className="badge bg-surface text-ink-2 ring-line/10">{o.order_type === 'delivery' ? 'Yetkazib berish' : 'Olib ketish'}</span>
        <span className={cn('badge', o.payment_status === 'paid' ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-surface text-ink-3 ring-line/10')}>
          {PAYMENT_LABEL[o.payment_method]} · {PAYMENT_STATUS_LABEL[o.payment_status]}
        </span>
        <span className="ml-auto text-xs text-ink-3">{dateTime(o.created_at)}</span>
      </div>

      {forward.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {forward.map((s, i) => (
            <button key={s} className={i === 0 ? 'btn-primary' : 'btn-ghost'} disabled={!!busy} onClick={() => change(s)}>
              {busy === s && <Spinner />} {NEXT_LABEL[s] ?? STATUS_LABEL[s]}
            </button>
          ))}
          {o.allowed_statuses?.includes('cancelled') && (
            <button className="btn-soft text-brand-700" disabled={!!busy} onClick={() => change('cancelled')}>Bekor qilish</button>
          )}
        </div>
      )}

      <div className="grid gap-3 rounded-2xl bg-surface p-4 text-sm sm:grid-cols-2">
        <div>
          <div className="text-xs text-ink-3">Mijoz</div>
          <div className="font-medium">{o.customer_name}</div>
          <a href={`tel:${o.customer_phone}`} className="font-medium text-brand-600">{formatPhone(o.customer_phone)}</a>
        </div>
        {o.branch && (
          <div>
            <div className="text-xs text-ink-3">Filial</div>
            <div className="font-medium">{o.branch.name}</div>
            <div className="text-xs text-ink-3">{o.branch.address}</div>
          </div>
        )}
        {o.order_type === 'delivery' && (
          <div>
            <div className="text-xs text-ink-3">Manzil {o.distance_km !== null && `· ${o.distance_km} km`}</div>
            <div className="font-medium">{o.address}</div>
            {o.address_details && <div className="text-xs text-ink-3">{o.address_details}</div>}
            {o.lat && o.lng && (
              <a className="text-xs font-medium text-brand-600" href={`https://yandex.uz/maps/?pt=${o.lng},${o.lat}&z=17&l=map`} target="_blank" rel="noreferrer">
                Xaritada ochish ↗
              </a>
            )}
          </div>
        )}
        {o.comment && (
          <div className="sm:col-span-2">
            <div className="text-xs text-ink-3">Izoh</div>
            <div className="font-medium">{o.comment}</div>
          </div>
        )}
      </div>

      <ul className="divide-y divide-line/5 text-sm">
        {o.items.map((it) => (
          <li key={it.id} className="flex justify-between gap-3 py-2.5">
            <div>
              <span className="font-semibold">{it.quantity} × </span>{it.name}
              {(it.options.size || it.options.extras?.length || it.options.sauce) && (
                <div className="text-xs text-ink-3">{[it.options.size?.name, ...(it.options.extras ?? []).map((e) => `+${e.name}`), it.options.sauce && `sous: ${it.options.sauce.name}`].filter(Boolean).join(', ')}</div>
              )}
            </div>
            <span className="tabular-nums">{money(it.line_total)}</span>
          </li>
        ))}
      </ul>
      <div className="space-y-1 border-t border-dashed border-line/10 pt-3 text-sm">
        <div className="flex justify-between"><span className="text-ink-3">Mahsulotlar</span><span>{money(o.subtotal)}</span></div>
        {o.discount > 0 && <div className="flex justify-between"><span className="text-ink-3">Promo {o.promo_code}</span><span>−{money(o.discount)}</span></div>}
        {o.bonus_used > 0 && <div className="flex justify-between"><span className="text-ink-3">Bonus</span><span>−{money(o.bonus_used)}</span></div>}
        {o.order_type === 'delivery' && <div className="flex justify-between"><span className="text-ink-3">Yetkazish</span><span>{money(o.delivery_fee)}</span></div>}
        <div className="flex justify-between pt-1 text-base font-bold"><span>Jami</span><span>{money(o.total)}</span></div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Tarix</h3>
        <ol className="space-y-2 border-l-2 border-surface-2 pl-4 text-xs">
          {o.history.map((h, i) => (
            <li key={i}>
              <span className="font-medium">{STATUS_LABEL[h.status as OrderStatus] ?? h.status}</span>
              {h.note && h.note !== STATUS_LABEL[h.status as OrderStatus] && <span className="text-ink-3"> — {h.note}</span>}
              <span className="ml-2 text-ink-4">{dateTime(h.created_at)}</span>
            </li>
          ))}
        </ol>
      </div>
      {o.payments && o.payments.length > 0 && (
        <div className="text-xs text-ink-3">
          {o.payments.map((p, i) => <div key={i}>{p.provider} #{p.provider_transaction_id}: {money(p.amount)} — {p.status}</div>)}
        </div>
      )}
      <button className="btn-ghost w-full" onClick={() => window.print()}>Chekni chop etish</button>
      <button className="sr-only" onClick={onClose}>Yopish</button>
    </div>
  );
}

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'active';
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') || 1);
  const openId = params.get('open');
  const [search, setSearch] = useState(q);
  const { data, error, loading, reload } = useFetch<Paginated<OrderRow>>(`/admin/orders?status=${status}&q=${encodeURIComponent(q)}&page=${page}`);

  useEffect(() => {
    const id = setInterval(reload, 30000);
    return () => clearInterval(id);
  }, [reload]);

  const set = (k: string, v: string) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v);
    else n.delete(k);
    if (k !== 'page' && k !== 'open') n.delete('page');
    setParams(n, { replace: k === 'open' ? false : true });
  };

  const quick = async (o: OrderRow, s: OrderStatus) => {
    try {
      await api.patch(`/admin/orders/${o.id}/status`, { status: s });
      toast(`#${o.code}: ${STATUS_LABEL[s]}`, 'success');
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };

  const counts = data?.meta.counts ?? {};

  return (
    <div>
      <PageHeader
        title="Buyurtmalar"
        subtitle="Har 30 soniyada avtomatik yangilanadi"
        actions={
          <form onSubmit={(e) => { e.preventDefault(); set('q', search.trim()); }} className="relative">
            <Icon name="search" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input className="input w-64 bg-card py-2.5 pl-10 shadow-card" placeholder="Kod, telefon yoki ism" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
        }
      />
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
        {FILTERS.map((f) => (
          <button key={f.v} onClick={() => set('status', f.v || 'all')} className={cn('chip py-2', (status === f.v || (f.v === '' && status === 'all')) ? 'bg-ink text-paper' : 'bg-card shadow-card hover:bg-surface-2')}>
            {f.label}
            <span className="text-xs opacity-60">{f.v === '' ? counts.all ?? '' : counts[f.v] ?? 0}</span>
          </button>
        ))}
      </div>

      {error && !data ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-surface/60">
                <tr>
                  <th className={th}>Buyurtma</th>
                  <th className={th}>Mijoz</th>
                  <th className={th}>Turi</th>
                  <th className={th}>Summa</th>
                  <th className={th}>To'lov</th>
                  <th className={th}>Holat</th>
                  <th className={th}>Amal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/5">
                {loading && !data
                  ? Array.from({ length: 6 }, (_, i) => (
                      <tr key={i}><td colSpan={7} className="p-3"><Skeleton className="h-8" /></td></tr>
                    ))
                  : data?.data.map((o) => (
                      <tr key={o.id} className="cursor-pointer transition hover:bg-surface/60" onClick={() => set('open', String(o.id))}>
                        <td className={td}>
                          <div className="font-semibold">#{o.code}</div>
                          <div className="text-xs text-ink-3">{dateTime(o.created_at)}</div>
                        </td>
                        <td className={td}>
                          <div className="font-medium">{o.customer_name}</div>
                          <div className="text-xs text-ink-3">{formatPhone(o.customer_phone)}</div>
                        </td>
                        <td className={td}>
                          <div className="flex items-center gap-1.5"><Icon name={o.order_type === 'delivery' ? 'truck' : 'bag'} size={16} className="text-ink-3" />{o.order_type === 'delivery' ? 'Yetkazish' : 'Olib ketish'}</div>
                          {o.address && <div className="max-w-[14rem] truncate text-xs text-ink-3">{o.address}</div>}
                        </td>
                        <td className={cn(td, 'whitespace-nowrap font-semibold tabular-nums')}>{money(o.total)}<div className="text-xs font-normal text-ink-3">{o.items_count} ta</div></td>
                        <td className={td}>
                          <div>{PAYMENT_LABEL[o.payment_method]}</div>
                          <div className={cn('text-xs', o.payment_status === 'paid' ? 'text-emerald-700' : 'text-ink-3')}>{PAYMENT_STATUS_LABEL[o.payment_status]}</div>
                        </td>
                        <td className={td}><span className={cn('badge', STATUS_TONE[o.status])}>{o.status_label}</span></td>
                        <td className={td} onClick={(e) => e.stopPropagation()}>
                          {o.allowed_statuses.filter((s) => s !== 'cancelled')[0] ? (
                            <button className="btn-dark btn-sm whitespace-nowrap" onClick={() => quick(o, o.allowed_statuses.filter((s) => s !== 'cancelled')[0])}>
                              {NEXT_LABEL[o.allowed_statuses.filter((s) => s !== 'cancelled')[0]]} →
                            </button>
                          ) : (
                            <span className="text-xs text-ink-4">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          {data && !data.data.length && <EmptyState icon="receipt" title="Buyurtmalar yo'q" text="Bu filtr bo'yicha buyurtma topilmadi." />}
        </div>
      )}
      {data && <Pagination page={page} total={data.meta.total} perPage={data.meta.per_page} onChange={(p) => set('page', String(p))} />}

      <Sheet open={!!openId} onClose={() => set('open', '')} title={openId ? `Buyurtma` : ''} wide>
        {openId && <OrderDetail id={Number(openId)} onChanged={reload} onClose={() => set('open', '')} />}
      </Sheet>
    </div>
  );
}
