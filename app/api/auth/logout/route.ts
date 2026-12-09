import { NextRequest, NextResponse } from 'next/server';
import {
  buildSessionCookieConfig,
  hasUntrustedOrigin,
  SESSION_COOKIE_NAME,
} from '../../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieConfig(request, 0));
  return response;
}