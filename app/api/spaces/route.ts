import { NextRequest, NextResponse } from 'next/server';
import { createSpaceApi, listSpacesApi, toErrorResponse } from '../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const activeOnly = request.nextUrl.searchParams.get('activeOnly') !== 'false';
    const spaces = await listSpacesApi(activeOnly);
    return NextResponse.json(spaces, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not load study spaces.');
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
    const created = await createSpaceApi(token, body);
    return NextResponse.json(created, { status: 201 });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not create study space.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
