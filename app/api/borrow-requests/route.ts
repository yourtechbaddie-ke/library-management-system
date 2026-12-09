import { NextRequest, NextResponse } from 'next/server';
import {
  createBorrowRequestApi,
  listBorrowRequestsApi,
  toErrorResponse,
} from '../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const token = extractBearerOrCookieToken(request);
    const scope = request.nextUrl.searchParams.get('scope') === 'all' ? 'all' : 'mine';
    const items = await listBorrowRequestsApi(token, scope);
    return NextResponse.json(items, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not load borrow requests.');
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
    const created = await createBorrowRequestApi(token, body);
    return NextResponse.json(created, { status: 201 });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not submit borrow request.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
