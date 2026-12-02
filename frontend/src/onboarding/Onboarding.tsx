import { useMemo, useState, type ReactNode } from 'react';
import { AddressPickerBody } from '../components/AddressPicker';
import { Wordmark } from '../components/Brand';
import Icon from '../components/Icon';
import Flag, { type FlagCode } from '../components/Flag';
import { t } from '../lib/i18n';
import { cn } from '../lib/format';
import { CITIES, COUNTRIES, cityById, usePrefs, type Lang } from '../lib/prefs';
import { useAddress, useCart } from '../store';

const LANGS: { v: Lang; flag: FlagCode; label: string; hint: string; title: string; sub: string }[] = [
  { v: 'uz', flag: 'UZ', label: "O'zbekcha", hint: 'Davom etish', title: 'Tilni tanlang', sub: 'Ilova shu tilda ishlaydi. Keyin profilda almashtirish mumkin.' },
  { v: 'ru', flag: 'RU', label: 'Русский', hint: 'Продолжить', title: 'Выберите язык', sub: 'Приложение будет на этом языке. Его можно сменить в профиле.' },
  { v: 'en', flag: 'GB', label: 'English', hint: 'Continue', title: 'Choose your language', sub: 'The app will use this language. You can change it in your profile.' },
];

type Step = 'lang' | 'country' | 'city' | 'address';
const ORDER: Step[] = ['lang', 'country', 'city', 'address'];

function Shell({ step, onBack, title, subtitle, children, footer }: { step: Step; onBack?: () => void; title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  const idx = ORDER.indexOf(step);
  return (
    <div className="fixed inset-0 z-[2500] flex flex-col bg-card pt-safe text-ink">
      <div className="flex h-14 shrink-0 items-center gap-3 px-4">
        {onBack ? (
          <button onClick={onBack} className="btn-icon h-10 w-10 bg-surface" aria-label={t('Orqaga')}>
            <Icon name="left" size={20} />
          </button>
        ) : (
          <Wordmark className="text-[26px]" dotClass="bg-ink" />
        )}
        <div className="ml-auto flex gap-1.5" aria-hidden="true">
          {ORDER.map((s, i) => (
            <span key={s} className={cn('h-1.5 rounded-full transition-all duration-300', i === idx ? 'w-6 bg-brand-600' : i < idx ? 'w-1.5 bg-brand-600' : 'w-1.5 bg-ink/15')} />
          ))}
        </div>
      </div>
      <div key={step} className="flex min-h-0 flex-1 flex-col animate-slide-in">
        <div className="px-5 pb-4 pt-3">
          <h1 className="text-[26px] font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-ink-3">{subtitle}</p>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="shrink-0 border-t border-line/5 bg-card px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">{footer}</div>}
      </div>
    </div>
  );
}

function Option({ selected, onClick, left, title, sub }: { selected: boolean; onClick: () => void; left?: ReactNode; title: string; sub?: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3.5 rounded-2xl px-4 py-3.5 text-left ring-1 transition active:scale-[.99]',
        selected ? 'bg-brand-50 ring-2 ring-brand-600' : 'bg-card ring-line/10 hover:bg-surface'
      )}
    >
      {left}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {sub && <span className="block text-xs text-ink-3">{sub}</span>}
      </span>
      <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition', selected ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink/20')}>
        {selected && <Icon name="check" size={14} strokeWidth={3} />}
      </span>
    </button>
  );
}

export default function Onboarding() {
  const prefs = usePrefs();
  const setAddress = useAddress((s) => s.set);
  const setOrderType = useCart((s) => s.setOrderType);
  const [step, setStep] = useState<Step>('lang');
  const [query, setQuery] = useState('');
  const go = (s: Step) => setStep(s);
  const lang = prefs.lang;

  const cities = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CITIES.filter((c) => !q || Object.values(c.name).some((n) => n.toLowerCase().includes(q)));
  }, [query]);

  if (step === 'lang') {
    return (
      <Shell
        step="lang"
        title={LANGS.find((l) => l.v === lang)?.title ?? 'Tilni tanlang'}
        subtitle={LANGS.find((l) => l.v === lang)?.sub}
        footer={<button className="btn-primary w-full py-4 text-base" onClick={() => go('country')}>{LANGS.find((l) => l.v === lang)?.hint}</button>}
      >
        <div className="space-y-2.5 px-5 pb-6 pt-1" role="radiogroup">
          {LANGS.map((l) => (
            <Option key={l.v} selected={lang === l.v} onClick={() => prefs.setLang(l.v)} left={<Flag code={l.flag} className="h-6 w-9" />} title={l.label} />
          ))}
        </div>
      </Shell>
    );
  }

  if (step === 'country') {
    return (
      <Shell
        step="country"
        onBack={() => go('lang')}
        title={t('Mamlakatni tanlang')}
        subtitle={t("Yetkazib berish hududini aniqlash uchun")}
        footer={<button className="btn-primary w-full py-4 text-base" onClick={() => go('city')}>{t('Davom etish')}</button>}
      >
        <div className="space-y-2.5 px-5 pb-6 pt-1" role="radiogroup">
          {COUNTRIES.map((c) => (
            <Option key={c.id} selected={prefs.country === c.id} onClick={() => prefs.setCountry(c.id)} left={<Flag code={c.flag} className="h-6 w-9" />} title={c.name[lang]} />
          ))}
          <p className="flex items-center gap-2 px-1 pt-2 text-xs text-ink-4">
            <Icon name="info" size={14} /> {t("Boshqa mamlakatlar tez orada qo'shiladi")}
          </p>
        </div>
      </Shell>
    );
  }

  if (step === 'city') {
    return (
      <Shell
        step="city"
        onBack={() => go('country')}
        title={t('Shaharni tanlang')}
        footer={<button className="btn-primary w-full py-4 text-base" onClick={() => go('address')}>{t('Davom etish')}</button>}
      >
        <div className="px-5 pb-6 pt-1">
          <div className="relative mb-3">
            <Icon name="search" size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-4" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Shahar qidirish')} className="input h-12 pl-11" aria-label={t('Shahar qidirish')} />
          </div>
          <div className="space-y-2" role="radiogroup">
            {cities.map((c) => (
              <Option
                key={c.id}
                selected={prefs.city === c.id}
                onClick={() => prefs.setCity(c.id)}
                left={<span className="grid h-10 w-10 place-items-center rounded-xl bg-surface text-brand-600"><Icon name="pin" size={18} /></span>}
                title={c.name[lang]}
              />
            ))}
            {!cities.length && <p className="py-8 text-center text-sm text-ink-3">{t('Hech narsa topilmadi')}</p>}
          </div>
        </div>
      </Shell>
    );
  }

  const city = cityById(prefs.city);
  return (
    <Shell step="address" onBack={() => go('city')} title={t('Yetkazib berish manzili')} subtitle={t("Xaritadan belgilang, joylashuvingizni aniqlang yoki qo'lda yozing")}>
      <AddressPickerBody
        initial={{ address: '', lat: city.lat, lng: city.lng }}
        onConfirm={(a) => {
          setAddress(a);
          setOrderType('delivery');
          prefs.finishOnboarding();
        }}
      />
      <div className="px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button
          className="btn-ghost w-full"
          onClick={() => {
            setOrderType('pickup');
            prefs.finishOnboarding();
          }}
        >
          <Icon name="bag" size={18} /> {t("O'zim olib ketaman")}
        </button>
      </div>
    </Shell>
  );
}
