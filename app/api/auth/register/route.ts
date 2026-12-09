import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN } from '../../../lib/server-api';
import { hasUntrustedOrigin } from '../../../lib/request-security';

const COOKIE = 'midnight_library_session';

export async function POST(request: NextRequest) {
  if (hasUntrustedOrigin(request)) return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  try {
    const registration = await request.json();
    const registered = await fetch(\`\${API_ORIGIN}/api/auth/register\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(registration),
      cache: 'no-store',
    });
    const registeredData = await registered.json().catch(() => ({}));
    if (!registered.ok) {
      return NextResponse.json(
        { message: Array.isArray(registeredData.message) ? registeredData.message.join(', ') : registeredData.message || 'Registration failed.' },
        { status: registered.status },
      );
    }

    const login = await fetch(\`\${API_ORIGIN}/api/auth/login\`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: registration.email, password: registration.password }),
      cache: 'no-store',
    });
    const loginData = await login.json().catch(() => ({}));
    if (!login.ok || !loginData.access_token || !loginData.user) {
      return NextResponse.json({
        registered: true,
        authenticated: false,
        user: registeredData,
        message: 'Your account was created. Please sign in to continue.',
      });
    }

    const response = NextResponse.json({ registered: true, authenticated: true, user: loginData.user });
    response.cookies.set(COOKIE, loginData.access_token, {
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