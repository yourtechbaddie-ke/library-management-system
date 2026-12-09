import { NextRequest, NextResponse } from 'next/server';
import {
  createInventoryBookApi,
  listBooksApi,
  toErrorResponse,
} from '../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const search = request.nextUrl.searchParams.get('search') ?? undefined;
    const genreId = request.nextUrl.searchParams.get('genreId') ?? undefined;
    const page = Number(request.nextUrl.searchParams.get('page') ?? '1') || 1;
    const limit = Number(request.nextUrl.searchParams.get('limit') ?? '60') || 60;
    const inventoryOnly = request.nextUrl.searchParams.get('inventoryOnly') === 'true';

    const result = await listBooksApi({ search, genreId, page, limit, inventoryOnly });
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'The live public-domain catalogue service is unavailable.');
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
    const created = await createInventoryBookApi(token, body);
    return NextResponse.json(created, { status: 201 });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not add book.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
