import { NextRequest } from 'next/server';

export const SESSION_COOKIE_NAME = 'midnight_library_session';

export function hasUntrustedOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHosts = new Set<string>();
    const forwardedHost = request.headers.get('x-forwarded-host');
    if (forwardedHost) {
      for (const h of forwardedHost.split(',')) {
        const clean = h.trim().toLowerCase();
        if (clean) expectedHosts.add(clean);
      }
    }
    const host = request.headers.get('host')?.trim().toLowerCase();
    if (host) expectedHosts.add(host);
    expectedHosts.add(request.nextUrl.host.toLowerCase());

    return !expectedHosts.has(originHost);
  } catch {
    return true;
  }
}

export function extractBearerOrCookieToken(request: NextRequest): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (token) return token;
  }
  return request.cookies.get(SESSION_COOKIE_NAME)?.value ?? null;
}

export function isHttpsRequest(request: NextRequest): boolean {
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (proto) return proto === 'https';
  return request.nextUrl.protocol === 'https:';
}

export function buildSessionCookieConfig(request: NextRequest, maxAge = 60 * 60 * 24) {
  const secure = isHttpsRequest(request) || process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure,
    sameSite: (secure ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
    maxAge,
    ...(secure ? { partitioned: true } : {}),
  };
}