import { useEffect, useState, type FormEvent } from 'react';
import Icon from '../../components/Icon';
import { ErrorState, Field, Skeleton, Spinner } from '../../components/ui';
import { api, ApiError } from '../../lib/api';
import { cn, dateTime } from '../../lib/format';
import type { DayKey, WorkingHours } from '../../lib/types';
import { useFetch } from '../../lib/useFetch';
import { toast, useAdminAuth, useConfig } from '../../store';
import { PageHeader, Toggle } from '../ui';

type S = { [k: string]: string | WorkingHours; working_hours: WorkingHours };
interface SettingsResp { settings: S; is_open: boolean; payments: { click: boolean; payme: boolean } }

const DAYS: { k: DayKey; label: string }[] = [
  { k: 'mon', label: 'Dushanba' }, { k: 'tue', label: 'Seshanba' }, { k: 'wed', label: 'Chorshanba' }, { k: 'thu', label: 'Payshanba' },
  { k: 'fri', label: 'Juma' }, { k: 'sat', label: 'Shanba' }, { k: 'sun', label: 'Yakshanba' },
];

const NUM_KEYS = ['restaurant_lat', 'restaurant_lng', 'delivery_base_fee', 'delivery_free_radius_km', 'delivery_per_km', 'delivery_max_km', 'free_delivery_from', 'min_order_amount', 'delivery_time_min', 'delivery_time_max', 'bonus_percent', 'bonus_max_spend_percent'];
const BOOL_KEYS = ['delivery_enabled', 'pickup_enabled', 'accepting_orders', 'telegram_notify_customers'];

/** Bot status + one-click webhook/menu setup; chat IDs and switches are saved with the other settings */
function TelegramCard({ chats, setChats, notify, setNotify }: { chats: string; setChats: (v: string) => void; notify: boolean; setNotify: (v: boolean) => void }) {
  const { data, reload } = useFetch<{ enabled: boolean; username: string; app_url: string }>('/admin/telegram');
  const [busy, setBusy] = useState(false);
  const connect = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ ok: boolean; username?: string; error?: string | null }>('/admin/telegram/setup', {});
      if (r.ok) toast(`Bot ulandi: @${r.username}`, 'success');
      else toast(r.error || "Ulab bo'lmadi", 'error');
      reload();
      void useConfig.getState().load();
    } catch (e) {
      toast((e as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="card space-y-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Telegram bot</h2>
        {data && (
          <span className={cn('badge', data.username ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-surface text-ink-3 ring-line/10')}>
            {data.username ? `@${data.username}` : data.enabled ? 'Ulanmagan' : "Token yo'q"}
          </span>
        )}
      </div>
      {data && !data.enabled ? (
        <p className="text-xs leading-relaxed text-ink-3">
          Bot tokeni serverda <code className="rounded bg-surface px-1">TELEGRAM_BOT_TOKEN</code> (Vercel) yoki <code className="rounded bg-surface px-1">api/config.php</code> → telegram.bot_token (PHP hosting) sifatida saqlanadi.
        </p>
      ) : (
        <>
          <button type="button" className="btn-dark w-full" onClick={connect} disabled={busy}>
            {busy ? <Spinner /> : <Icon name="refresh" size={16} />} {data?.username ? 'Botni qayta ulash' : 'Botni ulash'}
          </button>
          <p className="text-xs leading-relaxed text-ink-3">
            Webhook, “Menyu” tugmasi (Mini App) va buyruqlarni o'rnatadi. Sayt manzili: <b>{data?.app_url || '—'}</b>
          </p>
        </>
      )}
      <Field label="Admin chat ID lari" hint="Botga /id yozing — javobdagi raqamni kiriting. Bir nechta bo'lsa vergul bilan. Guruh uchun botni guruhga qo'shib, u yerda /id yozing.">
        <input className="input" value={chats} onChange={(e) => setChats(e.target.value)} placeholder="123456789, -1001234567890" />
      </Field>
      <Toggle checked={notify} onChange={setNotify} label="Mijozlarga buyurtma holatini yuborish" />
    </section>
  );
}

function Admins() {
  const { data, reload } = useFetch<{ id: number; name: string; email: string; role: string; is_active: boolean; last_login_at: string | null }[]>('/admin/admins');
  const me = useAdminAuth((s) => s.admin);
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'operator' });
  const [busy, setBusy] = useState(false);
  const add = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/admins', f);
      setF({ name: '', email: '', password: '', role: 'operator' });
      toast("Xodim qo'shildi", 'success');
      reload();
    } catch (err) {
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  const toggle = async (id: number, is_active: boolean) => {
    try {
      await api.patch(`/admin/admins/${id}`, { is_active });
      reload();
    } catch (err) {
      toast((err as ApiError).message, 'error');
    }
  };
  return (
    <section className="card p-5 lg:col-span-2">
      <h2 className="mb-4 font-semibold">Xodimlar</h2>
      <ul className="divide-y divide-line/5 text-sm">
        {data?.map((a) => (
          <li key={a.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{a.name} <span className="text-xs text-ink-3">· {a.role === 'owner' ? 'Egasi' : a.role === 'manager' ? 'Menejer' : 'Operator'}</span></div>
              <div className="text-xs text-ink-3">{a.email}{a.last_login_at && ` · oxirgi kirish ${dateTime(a.last_login_at)}`}</div>
            </div>
            {a.id !== me?.id && <Toggle checked={a.is_active} onChange={(v) => toggle(a.id, v)} />}
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-4 grid gap-2 rounded-2xl bg-surface p-3 sm:grid-cols-5">
        <input className="input bg-card py-2" placeholder="Ism" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
        <input className="input bg-card py-2" placeholder="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
        <input className="input bg-card py-2" placeholder="Parol (10+)" type="password" minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required />
        <select className="input bg-card py-2" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
          <option value="operator">Operator (faqat buyurtmalar)</option>
          <option value="manager">Menejer</option>
          <option value="owner">Egasi</option>
        </select>
        <button className="btn-dark py-2" disabled={busy}>Qo'shish</button>
      </form>
    </section>
  );
}

function ChangePassword() {
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/admin/auth/password', pw);
      setPw({ current_password: '', new_password: '' });
      toast('Parol yangilandi', 'success');
    } catch (err) {
      toast((err as ApiError).message, 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="card space-y-3 p-5">
      <h2 className="font-semibold">Mening parolim</h2>
      <input className="input" type="password" placeholder="Joriy parol" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} autoComplete="current-password" />
      <input className="input" type="password" placeholder="Yangi parol (kamida 10 belgi)" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} autoComplete="new-password" />
      <button className="btn-ghost" disabled={busy || pw.new_password.length < 10}>Yangilash</button>
    </form>
  );
}

export default function Settings() {
  const { data, error, reload, setData } = useFetch<SettingsResp>('/admin/settings');
  const [s, setS] = useState<S | null>(null);
  const [busy, setBusy] = useState(false);
  const admin = useAdminAuth((x) => x.admin);
  const loadConfig = useConfig((x) => x.load);

  useEffect(() => {
    if (data) setS(data.settings);
  }, [data]);

  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  if (!s || !data) return <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-64 rounded-3xl" />)}</div>;

  const set = (k: string, v: string) => setS({ ...s, [k]: v } as S);
  const str = (k: string) => String(s[k] ?? '');
  const setDay = (d: DayKey, patch: Partial<WorkingHours[DayKey]>) => setS({ ...s, working_hours: { ...s.working_hours, [d]: { ...s.working_hours[d], ...patch } } });
  const bool = (k: string) => str(k) === '1';

  const save = async () => {
    setBusy(true);
    const body: Record<string, unknown> = { ...s };
    NUM_KEYS.forEach((k) => (body[k] = Number(s[k])));
    BOOL_KEYS.forEach((k) => (body[k] = s[k] === '1'));
    try {
      setData(await api.put<SettingsResp>('/admin/settings', body));
      toast('Sozlamalar saqlandi', 'success');
      loadConfig();
    } catch (err) {
      const ae = err as ApiError;
      toast(Object.values(ae.errors)[0] ? `${ae.message}: ${Object.keys(ae.errors)[0]}` : ae.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const input = (k: string, label: string, opts: { type?: string; hint?: string; step?: string } = {}) => (
    <Field label={label} hint={opts.hint}>
      <input className="input" type={opts.type ?? 'text'} step={opts.step} value={str(k)} onChange={(e) => set(k, e.target.value)} />
    </Field>
  );

  return (
    <div>
      <PageHeader
        title="Sozlamalar"
        actions={<button type="button" className="btn-primary" onClick={save} disabled={busy}>{busy ? <Spinner /> : <Icon name="check" size={16} />} Saqlash</button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-4 rounded-3xl bg-night p-5 text-white">
        <span className={cn('h-3 w-3 rounded-full', data.is_open ? 'bg-emerald-400' : 'bg-brand-500')} />
        <div className="flex-1">
          <div className="font-semibold">{data.is_open ? 'Restoran ochiq — buyurtmalar qabul qilinmoqda' : 'Restoran yopiq — buyurtmalar qabul qilinmaydi'}</div>
          <div className="text-xs text-white/60">Ish vaqti va quyidagi tugma asosida avtomatik</div>
        </div>
        <label className="flex items-center gap-3 text-sm">
          Buyurtma qabul qilish
          <Toggle checked={bool('accepting_orders')} onChange={(v) => set('accepting_orders', v ? '1' : '0')} />
        </label>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Restoran</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {input('restaurant_name', 'Nomi')}
            {input('restaurant_phone', 'Telefon')}
          </div>
          {input('restaurant_address', 'Manzil')}
          <Field label="Biz haqimizda"><textarea className="input min-h-[90px]" value={str('restaurant_about')} onChange={(e) => set('restaurant_about', e.target.value)} maxLength={2000} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            {input('restaurant_lat', 'Kenglik (lat)', { type: 'number', step: '0.000001', hint: 'Masofa shu nuqtadan hisoblanadi' })}
            {input('restaurant_lng', 'Uzunlik (lng)', { type: 'number', step: '0.000001' })}
          </div>
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Yetkazib berish</h2>
          <div className="flex flex-wrap gap-6">
            <Toggle checked={bool('delivery_enabled')} onChange={(v) => set('delivery_enabled', v ? '1' : '0')} label="Yetkazib berish" />
            <Toggle checked={bool('pickup_enabled')} onChange={(v) => set('pickup_enabled', v ? '1' : '0')} label="Olib ketish" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {input('delivery_base_fee', "Bazaviy narx (so'm)", { type: 'number' })}
            {input('delivery_free_radius_km', 'Bazaviy radius (km)', { type: 'number', step: '0.1' })}
            {input('delivery_per_km', "Har qo'shimcha km (so'm)", { type: 'number' })}
            {input('delivery_max_km', 'Maksimal masofa (km)', { type: 'number', step: '0.1' })}
            {input('free_delivery_from', "Bepul yetkazish (so'mdan)", { type: 'number', hint: '0 — o‘chirilgan' })}
            {input('min_order_amount', "Minimal buyurtma (so'm)", { type: 'number' })}
            {input('delivery_time_min', 'Vaqt: dan (daqiqa)', { type: 'number' })}
            {input('delivery_time_max', 'Vaqt: gacha (daqiqa)', { type: 'number' })}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Ish vaqti</h2>
          <div className="space-y-2">
            {DAYS.map(({ k, label }) => {
              const d = s.working_hours[k];
              return (
                <div key={k} className="flex items-center gap-3 text-sm">
                  <span className="w-24 font-medium">{label}</span>
                  <input type="time" className="input w-28 py-2" value={d.open} disabled={d.closed} onChange={(e) => setDay(k, { open: e.target.value })} />
                  <span className="text-ink-4">—</span>
                  <input type="time" className="input w-28 py-2" value={d.close} disabled={d.closed} onChange={(e) => setDay(k, { close: e.target.value })} />
                  <label className="ml-auto flex items-center gap-2 text-xs text-ink-3"><input type="checkbox" checked={d.closed} onChange={(e) => setDay(k, { closed: e.target.checked })} /> Dam olish</label>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-ink-4">Yarim tundan keyin yopilsa (masalan 10:00 — 02:00) to'g'ri hisoblanadi.</p>
        </section>

        <div className="space-y-4">
          <section className="card space-y-3 p-5">
            <h2 className="font-semibold">Bonus tizimi</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {input('bonus_percent', 'Keshbek (%)', { type: 'number' })}
              {input('bonus_max_spend_percent', "Bonus bilan to'lash (maks %)", { type: 'number' })}
            </div>
          </section>
          <section className="card p-5">
            <h2 className="mb-3 font-semibold">Onlayn to'lov</h2>
            {(['click', 'payme'] as const).map((p) => (
              <div key={p} className="flex items-center justify-between border-b border-line/5 py-2.5 text-sm last:border-0">
                <span className="font-medium capitalize">{p}</span>
                <span className={cn('badge', data.payments[p] ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-surface text-ink-3 ring-line/10')}>{data.payments[p] ? 'Ulangan' : 'Ulanmagan'}</span>
              </div>
            ))}
            <p className="mt-3 text-xs leading-relaxed text-ink-3">
              Kalitlar xavfsizlik uchun serverdagi <code className="rounded bg-surface px-1">api/config.php</code> faylida saqlanadi. Ulanmagan usullar mijozga "Tez orada" deb ko'rsatiladi va hech qachon soxta "to'langan" holati berilmaydi.
            </p>
          </section>
          <TelegramCard
            chats={str('telegram_admin_chats')}
            setChats={(v) => set('telegram_admin_chats', v)}
            notify={str('telegram_notify_customers') !== '0'}
            setNotify={(v) => set('telegram_notify_customers', v ? '1' : '0')}
          />
        </div>

        <ChangePassword />
        {admin?.role === 'owner' && <Admins />}
      </div>
    </div>
  );
}
