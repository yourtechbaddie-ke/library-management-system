import { NextRequest, NextResponse } from 'next/server';
import {
  deleteInventoryBookApi,
  getBookApi,
  toErrorResponse,
  updateInventoryBookCopiesApi,
} from '../../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!/^(ol-[A-Za-z0-9_-]+|gutenberg-\d+|[A-Za-z0-9_-]{1,128})$/.test(id)) {
    return NextResponse.json({ message: 'Invalid book identifier.' }, { status: 400 });
  }

  try {
    const book = await getBookApi(id);
    if (!book) {
      return NextResponse.json({ message: 'Book not found in live or inventory catalogue.' }, { status: 404 });
    }
    return NextResponse.json(book, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not retrieve the book record.');
    return NextResponse.json({ message: err.message }, { status: err.status === 500 ? 503 : err.status });
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const { id } = await context.params;
  try {
    const token = extractBearerOrCookieToken(request);
    const body = await request.json().catch(() => ({}));
    const updated = await updateInventoryBookCopiesApi(token, id, Number(body?.copies ?? 1));
    return NextResponse.json(updated);
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not update book.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const { id } = await context.params;
  try {
    const token = extractBearerOrCookieToken(request);
    await deleteInventoryBookApi(token, id);
    return NextResponse.json({ success: true });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not delete book.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
