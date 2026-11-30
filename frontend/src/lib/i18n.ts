import { usePrefs, type Lang } from './prefs';
import ru from '../i18n/ru';
import en from '../i18n/en';

const dicts: Record<Exclude<Lang, 'uz'>, Record<string, string>> = { ru, en };

/**
 * Translate a UI string. The Uzbek text itself is the key, so untranslated strings
 * gracefully fall back to Uzbek. Placeholders: t('{n} ta taom', { n: 5 }).
 * The app tree is re-mounted when the language changes, so a plain function is enough.
 */
export function t(s: string, vars?: Record<string, string | number>): string {
  const lang = usePrefs.getState().lang;
  let out = lang === 'uz' ? s : dicts[lang][s] ?? s;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  return out;
}

export const currentLang = () => usePrefs.getState().lang;

/** Category names come from the DB in Uzbek — translate the known ones by slug */
const CATEGORY_NAMES: Record<string, Record<Lang, string>> = {
  combo: { uz: 'Kombo', ru: 'Комбо', en: 'Combos' },
  burger: { uz: 'Burger', ru: 'Бургеры', en: 'Burgers' },
  lavash: { uz: 'Lavash', ru: 'Лаваш', en: 'Lavash' },
  pizza: { uz: 'Pizza', ru: 'Пицца', en: 'Pizza' },
  cheesesteak: { uz: 'Cheesesteak', ru: 'Чизстейки', en: 'Cheesesteaks' },
  snacks: { uz: 'Gazaklar', ru: 'Закуски', en: 'Snacks' },
  drinks: { uz: 'Ichimliklar', ru: 'Напитки', en: 'Drinks' },
  'hot-dog': { uz: 'Hot-dog', ru: 'Хот-доги', en: 'Hot dogs' },
  sauces: { uz: 'Souslar', ru: 'Соусы', en: 'Sauces' },
};

export function catName(c: { slug?: string; name: string }): string {
  const lang = currentLang();
  const n = c.slug ? CATEGORY_NAMES[c.slug] : undefined;
  return n ? (lang === 'uz' ? c.name : n[lang]) : c.name;
}
