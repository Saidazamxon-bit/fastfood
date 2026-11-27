import { useState } from 'react';
import Icon from '../../components/Icon';
import { ErrorState, Skeleton } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn, dateTime, formatPhone, money } from '../../lib/format';
import type { Paginated } from '../../lib/types';
import { useFetch } from '../../lib/useFetch';
import { toast } from '../../store';
import { PageHeader, Pagination, td, th } from '../ui';

interface Customer { id: number; name: string; phone: string; email: string | null; bonus_balance: number; is_blocked: boolean; orders_count: number; total_spent: number; last_order_at: string | null; created_at: string }

export default function Customers() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useFetch<Paginated<Customer>>(`/admin/customers?q=${encodeURIComponent(q)}&page=${page}`);

  const patch = async (c: Customer, body: Record<string, unknown>, msg: string) => {
    try {
      await api.patch(`/admin/customers/${c.id}`, body);
      toast(msg, 'success');
      reload();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    }
  };
  const adjustBonus = (c: Customer) => {
    const v = prompt(`${c.name}: bonusni o'zgartirish (masalan 5000 yoki -2000)`);
    if (!v) return;
    const n = parseInt(v.replace(/\s/g, ''), 10);
    if (!Number.isFinite(n) || n === 0) return toast('Son kiriting', 'error');
    patch(c, { bonus_adjust: n, bonus_note: 'Administrator tomonidan' }, 'Bonus yangilandi');
  };

  return (
    <div>
      <PageHeader
        title="Mijozlar"
        subtitle={data ? `${data.meta.total} ta ro'yxatdan o'tgan mijoz` : undefined}
        actions={
          <div className="relative">
            <Icon name="search" size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input className="input w-64 bg-white py-2.5 pl-10 shadow-card" placeholder="Ism yoki telefon" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
        }
      />
      {error && !data ? <ErrorState message={error.message} onRetry={reload} /> : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-surface/60"><tr><th className={th}>Mijoz</th><th className={th}>Buyurtmalar</th><th className={th}>Jami xarid</th><th className={th}>Bonus</th><th className={th}>Oxirgi buyurtma</th><th className={th}></th></tr></thead>
            <tbody className="divide-y divide-black/5">
              {loading && !data ? Array.from({ length: 6 }, (_, i) => <tr key={i}><td colSpan={6} className="p-3"><Skeleton className="h-8" /></td></tr>) : data?.data.map((c) => (
                <tr key={c.id} className={cn(c.is_blocked && 'opacity-60')}>
                  <td className={td}>
                    <div className="font-medium">{c.name} {c.is_blocked && <span className="badge ml-1 bg-brand-50 text-brand-700 ring-brand-200">Bloklangan</span>}</div>
                    <a href={`tel:${c.phone}`} className="text-xs text-ink-3">{formatPhone(c.phone)}</a>
                  </td>
                  <td className={cn(td, 'tabular-nums')}>{c.orders_count}</td>
                  <td className={cn(td, 'font-semibold tabular-nums')}>{money(c.total_spent)}</td>
                  <td className={td}><button className="tabular-nums underline decoration-dotted underline-offset-4" onClick={() => adjustBonus(c)}>{money(c.bonus_balance)}</button></td>
                  <td className={cn(td, 'text-xs text-ink-3')}>{c.last_order_at ? dateTime(c.last_order_at) : '—'}</td>
                  <td className={cn(td, 'text-right')}>
                    <button className="btn-ghost btn-sm" onClick={() => patch(c, { is_blocked: !c.is_blocked }, c.is_blocked ? 'Blokdan chiqarildi' : 'Bloklandi')}>{c.is_blocked ? 'Blokdan chiqarish' : 'Bloklash'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={page} total={data.meta.total} perPage={data.meta.per_page} onChange={setPage} />}
    </div>
  );
}
