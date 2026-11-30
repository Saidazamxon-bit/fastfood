import { useEffect, useState } from 'react';
import { api, ApiError } from './api';
import type { CartLine, Quote } from './types';
import { usePrefs } from './prefs';
import { currentPickupBranch } from '../components/Branches';

export interface QuoteInput {
  lines: CartLine[];
  orderType: 'delivery' | 'pickup';
  lat?: number | null;
  lng?: number | null;
  promoCode?: string;
  useBonus?: boolean;
  phone?: string;
}

export function quoteBody(i: QuoteInput) {
  return {
    items: i.lines.map((l) => ({ product_id: l.product_id, quantity: l.quantity, size_id: l.size_id, sauce_id: l.sauce_id, extra_ids: l.extra_ids })),
    order_type: i.orderType,
    lat: i.orderType === 'delivery' ? i.lat ?? null : null,
    lng: i.orderType === 'delivery' ? i.lng ?? null : null,
    promo_code: i.promoCode || '',
    use_bonus: !!i.useBonus,
    phone: i.phone || undefined,
    branch_id: i.orderType === 'pickup' ? currentPickupBranch()?.id || undefined : undefined,
    city: usePrefs.getState().city,
  };
}

/** Server-side price calculation, debounced. Server is the only source of truth for money. */
export function useQuote(input: QuoteInput, authKey: string | null) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const body = JSON.stringify(quoteBody(input));

  useEffect(() => {
    if (!input.lines.length) {
      setQuote(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const t = setTimeout(() => {
      api
        .post<Quote>('/cart/quote', JSON.parse(body))
        .then((q) => {
          if (!cancelled) {
            setQuote(q);
            setError(null);
          }
        })
        .catch((e) => !cancelled && setError(e instanceof ApiError ? e : new ApiError(0, String(e))))
        .finally(() => !cancelled && setLoading(false));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, authKey]);

  return { quote, error, loading };
}
