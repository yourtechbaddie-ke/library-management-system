import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN } from '../../../lib/server-api';

const COOKIE = 'midnight_library_session';

export async function POST(request: NextRequest) {
  try {
    const credentials = await request.json();
    const upstream = await fetch(\`\${API_ORIGIN}/api/auth/login\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(credentials),
      cache: 'no-store',
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return NextResponse.json(
        { message: Array.isArray(data.message) ? data.message.join(', ') : data.message || 'Sign in failed.' },
        { status: upstream.status },
      );
    }
    if (!data.access_token || !data.user) {
      return NextResponse.json({ message: 'The authentication service returned an invalid response.' }, { status: 502 });
    }

    const response = NextResponse.json({ user: data.user });
    response.cookies.set(COOKIE, data.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch {
    return NextResponse.json({ message: 'The library service is temporarily unavailable. Please try again.' }, { status: 503 });
  }
}