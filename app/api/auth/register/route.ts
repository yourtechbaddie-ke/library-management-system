import { NextRequest, NextResponse } from 'next/server';
import { syncOrGetUserProfile, toErrorResponse } from '../../../lib/backend-service';
import { firebaseSignUpWithPassword } from '../../../lib/firebase-rest';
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
  try {
    const body = (await request.json().catch(() => null)) as
      | { name?: string; email?: string; password?: string }
      | null;
    const name = body?.name?.trim() || '';
    const email = body?.email?.trim() || '';
    const password = body?.password || '';
    if (!name || !email || password.length < 8) {
      return NextResponse.json(
        { message: 'Name, email, and a password of at least 8 characters are required.' },
        { status: 400 },
      );
    }

    const { idToken } = await firebaseSignUpWithPassword(name, email, password);
    const user = await syncOrGetUserProfile(idToken);

    const response = NextResponse.json({
      registered: true,
      authenticated: true,
      user,
      access_token: idToken,
    });
    response.cookies.set(SESSION_COOKIE_NAME, idToken, buildSessionCookieConfig(request));
    return response;
  } catch (cause) {
    const err = toErrorResponse(cause, 'Registration failed.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}