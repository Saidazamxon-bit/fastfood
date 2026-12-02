import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Lang = 'uz' | 'ru' | 'en';

export interface City {
  id: string;
  name: Record<Lang, string>;
  lat: number;
  lng: number;
}

export const COUNTRIES = [{ id: 'UZ', flag: 'UZ' as const, name: { uz: "O'zbekiston", ru: 'Узбекистан', en: 'Uzbekistan' } as Record<Lang, string> }];

export const CITIES: City[] = [
  { id: 'tashkent', name: { uz: 'Toshkent', ru: 'Ташкент', en: 'Tashkent' }, lat: 41.3111, lng: 69.2797 },
  { id: 'andijan', name: { uz: 'Andijon', ru: 'Андижан', en: 'Andijan' }, lat: 40.7821, lng: 72.3442 },
  { id: 'samarkand', name: { uz: 'Samarqand', ru: 'Самарканд', en: 'Samarkand' }, lat: 39.6542, lng: 66.9597 },
  { id: 'namangan', name: { uz: 'Namangan', ru: 'Наманган', en: 'Namangan' }, lat: 40.9983, lng: 71.6726 },
  { id: 'fergana', name: { uz: "Farg'ona", ru: 'Фергана', en: 'Fergana' }, lat: 40.3864, lng: 71.7864 },
  { id: 'bukhara', name: { uz: 'Buxoro', ru: 'Бухара', en: 'Bukhara' }, lat: 39.7681, lng: 64.4556 },
  { id: 'kokand', name: { uz: "Qo'qon", ru: 'Коканд', en: 'Kokand' }, lat: 40.5286, lng: 70.9425 },
  { id: 'chirchiq', name: { uz: 'Chirchiq', ru: 'Чирчик', en: 'Chirchiq' }, lat: 41.4689, lng: 69.5822 },
  { id: 'nukus', name: { uz: 'Nukus', ru: 'Нукус', en: 'Nukus' }, lat: 42.4619, lng: 59.6166 },
  { id: 'qarshi', name: { uz: 'Qarshi', ru: 'Карши', en: 'Qarshi' }, lat: 38.8606, lng: 65.7891 },
  { id: 'termez', name: { uz: 'Termiz', ru: 'Термез', en: 'Termez' }, lat: 37.2242, lng: 67.2783 },
  { id: 'jizzakh', name: { uz: 'Jizzax', ru: 'Джизак', en: 'Jizzakh' }, lat: 40.1158, lng: 67.8422 },
  { id: 'urgench', name: { uz: 'Urganch', ru: 'Ургенч', en: 'Urgench' }, lat: 41.55, lng: 60.6333 },
  { id: 'navoi', name: { uz: 'Navoiy', ru: 'Навои', en: 'Navoi' }, lat: 40.0844, lng: 65.3792 },
];

interface PrefsState {
  lang: Lang;
  country: string;
  city: string;
  onboarded: boolean;
  setLang: (l: Lang) => void;
  setCountry: (c: string) => void;
  setCity: (c: string) => void;
  finishOnboarding: () => void;
}

const storage = createJSONStorage(() => ({
  getItem: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
  removeItem: (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
}));

function detectLang(): Lang {
  const n = (typeof navigator !== 'undefined' ? navigator.language : 'uz').toLowerCase();
  return n.startsWith('ru') ? 'ru' : n.startsWith('en') ? 'en' : 'uz';
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      lang: detectLang(),
      country: 'UZ',
      city: 'tashkent',
      onboarded: false,
      setLang: (lang) => {
        document.documentElement.lang = lang;
        set({ lang });
      },
      setCountry: (country) => set({ country }),
      setCity: (city) => set({ city }),
      finishOnboarding: () => set({ onboarded: true }),
    }),
    { name: 'ff_prefs', storage }
  )
);

export const cityById = (id: string) => CITIES.find((c) => c.id === id) ?? CITIES[0];
