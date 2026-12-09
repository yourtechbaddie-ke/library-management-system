import { NextRequest, NextResponse } from 'next/server';
import {
  clearReadingListApi,
  listReadingListApi,
  saveReadingListItemApi,
  toErrorResponse,
} from '../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const token = extractBearerOrCookieToken(request);
    const items = await listReadingListApi(token);
    return NextResponse.json(items, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not load reading list.');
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
    await saveReadingListItemApi(token, body);
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not save to reading list.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}

export async function DELETE(request: NextRequest) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  try {
    const token = extractBearerOrCookieToken(request);
    await clearReadingListApi(token);
    return NextResponse.json({ success: true });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not clear reading list.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
