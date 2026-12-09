import { NextRequest, NextResponse } from 'next/server';
import {
  createSpaceBookingApi,
  listBookingsApi,
  toErrorResponse,
} from '../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const token = extractBearerOrCookieToken(request);
    const scope = request.nextUrl.searchParams.get('scope') === 'all' ? 'all' : 'mine';
    const bookings = await listBookingsApi(token, scope);
    return NextResponse.json(bookings, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not load bookings.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}

export async function POST(request: NextRequest) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  try {
    const token = extractBearerOrCookieToken(request);
    const body = await request.json().catch(() => ({}));
    const created = await createSpaceBookingApi(token, body);
    return NextResponse.json(created, { status: 201 });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not reserve this study space.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
