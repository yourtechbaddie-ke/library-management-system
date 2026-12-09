import { auth } from './firebase';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cleanPath = path.replace(/^\/+/, '');
  const targetUrl = cleanPath.startsWith('api/') ? `/${cleanPath}` : `/api/${cleanPath}`;
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  if (typeof window !== 'undefined' && !headers.has('Authorization') && auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);
    } catch {
      // Proceed without Bearer header; session cookie or public route handles auth
    }
  }

  const response = await fetch(targetUrl, {
    ...init,
    headers,
    credentials: 'same-origin',
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message;
    throw new ApiError(
      Array.isArray(message) ? message.join(', ') : message || `Request failed (${response.status})`,
      response.status,
    );
  }
  return data as T;
}
