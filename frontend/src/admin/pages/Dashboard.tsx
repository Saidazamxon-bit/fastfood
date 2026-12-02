import { useState } from 'react';
import { Link } from 'react-router-dom';
import Icon, { type IconName } from '../../components/Icon';
import { ErrorState, Skeleton } from '../../components/ui';
import { cn, money, monthLabel, num, PAYMENT_LABEL, shortDate, shortMoney, STATUS_TONE, time } from '../../lib/format';
import type { OrderStatus, PaymentMethod } from '../../lib/types';
import { useFetch } from '../../lib/useFetch';
import { PageHeader } from '../ui';

interface DashboardData {
  today: { orders: number; revenue: number; avg_check: number };
  yesterday: { orders: number; revenue: number };
  month: { orders: number; revenue: number; avg_check: number };
  prev_month: { orders: number; revenue: number };
  active_orders: number;
  new_orders: number;
  customers_total: number;
  customers_new_month: number;
  daily: { date: string; orders: number; revenue: number }[];
  monthly: { month: string; orders: number; revenue: number }[];
  top_products: { product_id: number | null; name: string; qty: number; revenue: number }[];
  payment_mix: { method: PaymentMethod; orders: number; revenue: number }[];
  recent_orders: { id: number; code: string; customer_name: string; total: number; status: OrderStatus; status_label: string; created_at: string; order_type: string }[];
}

const WEEKDAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const MONTHS_FULL = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
function todayLabel() {
  const d = new Date();
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS_FULL[d.getMonth()]}`;
}

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev) return null;
  const pct = Math.round(((now - prev) / prev) * 100);
  const up = pct >= 0;
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-xs font-semibold', up ? 'text-emerald-700' : 'text-brand-700')}>
      {up ? '▲' : '▼'} {Math.abs(pct)}%
    </span>
  );
}

function Stat({ label, value, sub, icon, delta }: { label: string; value: string; sub?: React.ReactNode; icon: IconName; delta?: React.ReactNode }) {
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs text-ink-3 sm:text-sm">{label}</span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-surface text-ink-2 sm:h-9 sm:w-9"><Icon name={icon} size={17} /></span>
      </div>
      <div className="mt-2 truncate text-lg font-bold tabular-nums tracking-tight sm:mt-3 sm:text-2xl">{value}</div>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-3 sm:text-xs">{delta}<span className="min-w-0">{sub}</span></div>
    </div>
  );
}

/** Single-series bar chart: one hue (magnitude), recessive grid, hover tooltip, no legend needed. */
function BarChart({ data, height = 330, labelEvery = 1 }: { data: { label: string; full: string; value: number; orders: number }[]; height?: number; labelEvery?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const nice = (() => {
    const raw = max / 4;
    const p = Math.pow(10, Math.floor(Math.log10(raw)));
    const s = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => x * p >= raw) ?? 10;
    return s * p * 4;
  })();
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * nice);
  const W = 1000;
  const H = height;
  const padL = 48;
  const padB = 24;
  const plotW = W - padL;
  const plotH = H - padB - 8;
  const slot = plotW / data.length;
  const barW = Math.max(4, Math.min(28, slot - 2)); // 2px surface gap between neighbours

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Daromad grafigi" onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => {
          const y = 8 + plotH - (t / nice) * plotH;
          return (
            <g key={t}>
              <line x1={padL} x2={W} y1={y} y2={y} style={{ stroke: "rgb(var(--ink))" }} strokeOpacity={t === 0 ? 0.25 : 0.06} />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" style={{ fill: "rgb(var(--ink-3))" }}>{shortMoney(t)}</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (d.value / nice) * plotH;
          const x = padL + i * slot + (slot - barW) / 2;
          const y = 8 + plotH - h;
          const r = Math.min(4, barW / 2, h);
          return (
            <g key={i} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${d.full}: ${money(d.value)}`}>
              {/* hit target bigger than the mark */}
              <rect x={padL + i * slot} y={8} width={slot} height={plotH} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${x},${8 + plotH} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + barW - r},${y} Q${x + barW},${y} ${x + barW},${y + r} L${x + barW},${8 + plotH} Z`}
                  fill="#e0261a"
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              )}
              {i % labelEvery === 0 && (
                <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize="11" style={{ fill: "rgb(var(--ink-3))" }}>{d.label}</text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-night px-3 py-2 text-xs text-white shadow-lift"
          style={{ left: `${((padL + hover * slot + slot / 2) / W) * 100}%` }}
        >
          <div className="text-white/60">{data[hover].full}</div>
          <div className="font-semibold tabular-nums">{money(data[hover].value)}</div>
          <div className="text-white/60">{data[hover].orders} ta buyurtma</div>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { data, error, reload } = useFetch<DashboardData>('/admin/dashboard');
  const [range, setRange] = useState<'daily' | 'monthly'>('daily');

  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-32 rounded-3xl" />)}</div>
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    );
  }

  const chartData =
    range === 'daily'
      ? data.daily.map((d) => ({ label: shortDate(d.date).split(' ')[0], full: shortDate(d.date), value: d.revenue, orders: d.orders }))
      : data.monthly.map((m) => ({ label: monthLabel(m.month).split(' ')[0], full: monthLabel(m.month), value: m.revenue, orders: m.orders }));
  const maxTop = Math.max(1, ...data.top_products.map((t) => t.qty));
  const payTotal = data.payment_mix.reduce((s, p) => s + p.orders, 0) || 1;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={todayLabel()}
        actions={
          <Link to="/admin/orders?status=active" className="btn-dark">
            <Icon name="receipt" size={16} /> Faol buyurtmalar: {data.active_orders}
          </Link>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label="Bugungi savdo" value={money(data.today.revenue)} icon="chart" delta={<Delta now={data.today.revenue} prev={data.yesterday.revenue} />} sub="kechaga nisbatan" />
        <Stat label="Bugungi buyurtmalar" value={num(data.today.orders)} icon="receipt" delta={<Delta now={data.today.orders} prev={data.yesterday.orders} />} sub={`o'rtacha chek ${money(data.today.avg_check)}`} />
        <Stat label="Oylik savdo" value={money(data.month.revenue)} icon="layers" delta={<Delta now={data.month.revenue} prev={data.prev_month.revenue} />} sub={`${num(data.month.orders)} ta buyurtma`} />
        <Stat label="Mijozlar" value={num(data.customers_total)} icon="users" sub={`bu oy +${data.customers_new_month} yangi`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card p-5 xl:col-span-2">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">Savdo dinamikasi</h2>
              <p className="text-xs text-ink-3">{range === 'daily' ? "So'nggi 30 kun" : "So'nggi 12 oy"} · bekor qilinganlarsiz</p>
            </div>
            <div className="flex rounded-xl bg-surface p-1 text-xs font-medium">
              {(['daily', 'monthly'] as const).map((r) => (
                <button key={r} onClick={() => setRange(r)} className={cn('rounded-lg px-3 py-1.5 transition', range === r ? 'bg-card shadow-sm' : 'text-ink-3')}>
                  {r === 'daily' ? 'Kunlik' : 'Oylik'}
                </button>
              ))}
            </div>
          </div>
          <BarChart data={chartData} labelEvery={range === 'daily' ? 3 : 1} />
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Top mahsulotlar <span className="text-xs font-normal text-ink-3">· 30 kun</span></h2>
          <ul className="space-y-3">
            {data.top_products.map((t) => (
              <li key={t.name}>
                <div className="flex justify-between gap-2 text-sm">
                  <span className="truncate font-medium">{t.name}</span>
                  <span className="shrink-0 tabular-nums text-ink-3">{num(t.qty)} ta</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
                  <div className="h-full rounded-full bg-brand-600" style={{ width: `${(t.qty / maxTop) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <section className="card overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between p-5 pb-3">
            <h2 className="font-semibold">So'nggi buyurtmalar</h2>
            <Link to="/admin/orders" className="text-sm font-medium text-brand-600">Barchasi</Link>
          </div>
          <ul className="divide-y divide-line/5">
            {data.recent_orders.map((o) => (
              <li key={o.id}>
                <Link to={`/admin/orders?open=${o.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-surface">
                  <span className="w-16 font-semibold">#{o.code}</span>
                  <span className="min-w-0 flex-1 truncate">{o.customer_name}</span>
                  <span className={cn('badge hidden sm:inline-flex', STATUS_TONE[o.status])}>{o.status_label}</span>
                  <span className="w-12 text-right text-xs text-ink-3">{time(o.created_at)}</span>
                  <span className="w-28 text-right font-semibold tabular-nums">{money(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">To'lov usullari <span className="text-xs font-normal text-ink-3">· bu oy</span></h2>
          <ul className="space-y-3">
            {data.payment_mix.map((p) => (
              <li key={p.method} className="text-sm">
                <div className="flex justify-between"><span className="font-medium">{PAYMENT_LABEL[p.method]}</span><span className="tabular-nums text-ink-3">{Math.round((p.orders / payTotal) * 100)}% · {num(p.orders)}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-ink" style={{ width: `${(p.orders / payTotal) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
          <div className="mt-6 rounded-2xl bg-surface p-4 text-sm">
            <div className="text-ink-3">Oylik o'rtacha chek</div>
            <div className="text-xl font-bold">{money(data.month.avg_check)}</div>
          </div>
        </section>
      </div>
    </div>
  );
}
