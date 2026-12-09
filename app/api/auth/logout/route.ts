import { NextRequest, NextResponse } from 'next/server';
import { hasUntrustedOrigin } from '../../../lib/request-security';

export async function POST(request: NextRequest) {
  if (hasUntrustedOrigin(request)) return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  const response = NextResponse.json({ success: true });
  response.cookies.set('midnight_library_session', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}