export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const cleanPath = path.replace(/^\/+/, '');
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const response = await fetch(\`/api/backend/\${cleanPath}\`, {
    ...init,
    headers,
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message;
    throw new ApiError(
      Array.isArray(message) ? message.join(', ') : message || \`Request failed (\${response.status})\`,
      response.status,
    );
  }
  return data as T;
}