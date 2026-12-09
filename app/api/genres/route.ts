import { NextRequest, NextResponse } from 'next/server';
import { createGenreApi, listGenresApi, toErrorResponse } from '../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const customOnly = request.nextUrl.searchParams.get('customOnly') === 'true';
    const genres = await listGenresApi(customOnly);
    return NextResponse.json(genres, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not load subjects.');
    return NextResponse.json({ message: err.message }, { status: err.status === 500 ? 503 : err.status });
  }
}

export async function POST(request: NextRequest) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  try {
    const token = extractBearerOrCookieToken(request);
    const body = await request.json().catch(() => ({}));
    const created = await createGenreApi(token, body);
    return NextResponse.json(created, { status: 201 });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not create subject.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
