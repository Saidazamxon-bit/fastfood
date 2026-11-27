import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';

/** Minimal data-fetching hook with abort + reload. Keeps previous data while reloading. */
export function useFetch<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(!!path);
  const [tick, setTick] = useState(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    api
      .get<T>(path, ctrl.signal)
      .then((d) => mounted.current && setData(d))
      .catch((e) => {
        if (e?.name !== 'AbortError' && mounted.current) setError(e instanceof ApiError ? e : new ApiError(0, String(e)));
      })
      .finally(() => !ctrl.signal.aborted && mounted.current && setLoading(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick, ...deps]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload, setData };
}
