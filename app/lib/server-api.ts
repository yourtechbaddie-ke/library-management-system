const configuredApiOrigin =
  process.env.LIBRARY_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'https://midnight-library-api.onrender.com';

export const API_ORIGIN = configuredApiOrigin.replace(/\/+$/, '');

export async function apiServerRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : \`/\${path}\`;
  const response = await fetch(\`\${API_ORIGIN}\${normalizedPath}\`, {
    ...init,
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
      ...(init.headers || {}),
    },
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.message;
    throw new Error(Array.isArray(message) ? message.join(', ') : message || \`API request failed (\${response.status})\`);
  }
  return data as T;
}