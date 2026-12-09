import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { API_ORIGIN } from '../../../lib/server-api';

const COOKIE = 'midnight_library_session';

export async function GET() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return NextResponse.json({ user: null }, { status: 200 });

  try {
    const upstream = await fetch(\`\${API_ORIGIN}/api/users/profile\`, {
      headers: { Authorization: \`Bearer \${token}\`, Accept: 'application/json' },
      cache: 'no-store',
    });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || !data) {
      const response = NextResponse.json({ user: null }, { status: 200 });
      response.cookies.set(COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
      return response;
    }
    return NextResponse.json({ user: data });
  } catch {
    return NextResponse.json({ user: null, message: 'Session verification is temporarily unavailable.' }, { status: 503 });
  }
}