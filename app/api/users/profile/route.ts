import { NextRequest, NextResponse } from 'next/server';
import { syncOrGetUserProfile, toErrorResponse } from '../../../lib/backend-service';
import { extractBearerOrCookieToken } from '../../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const token = extractBearerOrCookieToken(request);
    if (!token) {
      return NextResponse.json({ message: 'Authentication required.' }, { status: 401 });
    }
    const profile = await syncOrGetUserProfile(token);
    return NextResponse.json(profile, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not load profile.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
