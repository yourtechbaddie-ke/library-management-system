import { NextRequest, NextResponse } from 'next/server';
import { syncOrGetUserProfile, toErrorResponse } from '../../../lib/backend-service';
import { firebaseSignInWithPassword } from '../../../lib/firebase-rest';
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
      | { email?: string; password?: string }
      | null;
    const email = body?.email?.trim();
    const password = body?.password;
    if (!email || !password) {
      return NextResponse.json({ message: 'Email and password are required.' }, { status: 400 });
    }

    const { idToken } = await firebaseSignInWithPassword(email, password);
    const user = await syncOrGetUserProfile(idToken);

    const response = NextResponse.json({ user, access_token: idToken });
    response.cookies.set(SESSION_COOKIE_NAME, idToken, buildSessionCookieConfig(request));
    return response;
  } catch (cause) {
    const err = toErrorResponse(cause, 'Sign in failed.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}