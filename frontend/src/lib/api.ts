/** Site base path: '/' normally, '/Appetit/' when the site lives in a sub-folder (APP_BASE at build time) */
export const BASE_URL: string = import.meta.env.BASE_URL || '/';
export const API_BASE: string = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || `${BASE_URL}api`;

export class ApiError extends Error {
  status: number;
  code?: string;
  errors: Record<string, string>;
  constructor(status: number, message: string, errors: Record<string, string> = {}, code?: string) {
    super(message);
    this.status = status;
    this.errors = errors;
    this.code = code;
  }
}

type TokenGetter = () => string | null;
let userToken: TokenGetter = () => null;
let adminToken: TokenGetter = () => null;
let onUserUnauthorized: () => void = () => {};
let onAdminUnauthorized: () => void = () => {};

export function configureApi(opts: {
  userToken: TokenGetter;
  adminToken: TokenGetter;
  onUserUnauthorized: () => void;
  onAdminUnauthorized: () => void;
}) {
  userToken = opts.userToken;
  adminToken = opts.adminToken;
  onUserUnauthorized = opts.onUserUnauthorized;
  onAdminUnauthorized = opts.onAdminUnauthorized;
}

interface RequestOpts {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  admin?: boolean;
}

export async function request<T>(path: string, opts: RequestOpts = {}): Promise<T> {
  const isAdmin = opts.admin ?? path.startsWith('/admin');
  const token = isAdmin ? adminToken() : userToken();
  const headers: Record<string, string> = { Accept: 'application/json' };
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) {
    body = opts.body;
  } else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(API_BASE + path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, navigator.onLine ? 'Server bilan aloqa yo\'q. Birozdan so\'ng urinib ko\'ring.' : 'Internet aloqasi yo\'q');
  }
  let data: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError(res.status, 'Serverdan noto\'g\'ri javob keldi');
    }
  }
  if (!res.ok) {
    const err = (data as { error?: { message?: string; errors?: Record<string, string>; code?: string } } | null)?.error;
    if (res.status === 401 && token) {
      (isAdmin ? onAdminUnauthorized : onUserUnauthorized)();
    }
    throw new ApiError(res.status, err?.message || `Xatolik (${res.status})`, err?.errors || {}, err?.code);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: body ?? {} }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body: body ?? {} }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body: body ?? {} }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/** Resolves product images: absolute URLs pass through, server paths are prefixed with API origin */
export function imageUrl(src: string | null | undefined, width?: number): string | null {
  if (!src) return null;
  if (/^https?:\/\//.test(src)) {
    if (width && src.includes('images.unsplash.com')) {
      return src.replace(/([?&])w=\d+/, `$1w=${width}`);
    }
    return src;
  }
  if (src.startsWith('/img/')) return BASE_URL + src.slice(1); // bundled with the frontend
  if (src.startsWith('/api/')) return API_BASE + src.slice(4); // uploaded media served by the API
  if (src.startsWith('/')) {
    const origin = API_BASE.startsWith('http') ? new URL(API_BASE).origin : '';
    return origin + src;
  }
  return `${API_BASE}/${src}`;
}
