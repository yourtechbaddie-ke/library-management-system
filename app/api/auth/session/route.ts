import { NextRequest, NextResponse } from 'next/server';
import { syncOrGetUserProfile, toErrorResponse } from '../../../lib/backend-service';
import {
  buildSessionCookieConfig,
  extractBearerOrCookieToken,
  hasUntrustedOrigin,
  SESSION_COOKIE_NAME,
} from '../../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const token = extractBearerOrCookieToken(request);
  if (!token) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  try {
    const user = await syncOrGetUserProfile(token);
    return NextResponse.json({ user }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    const response = NextResponse.json({ user: null }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieConfig(request, 0));
    return response;
  }
}

export async function POST(request: NextRequest) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  try {
    const body = (await request.json().catch(() => null)) as { idToken?: string } | null;
    const token = body?.idToken || extractBearerOrCookieToken(request);
    if (!token) {
      return NextResponse.json({ message: 'Missing authentication token.' }, { status: 400 });
    }

    const user = await syncOrGetUserProfile(token);
    const response = NextResponse.json({ user }, { status: 200 });
    response.cookies.set(SESSION_COOKIE_NAME, token, buildSessionCookieConfig(request));
    return response;
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not verify session.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}