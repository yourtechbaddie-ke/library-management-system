import { NextRequest, NextResponse } from 'next/server';
import {
  deleteBookReviewApi,
  listBookReviewsApi,
  toErrorResponse,
  upsertBookReviewApi,
} from '../../../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const reviews = await listBookReviewsApi(id);
    return NextResponse.json(reviews, { headers: { 'Cache-Control': 'no-store' } });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not load reviews.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const { id } = await context.params;
  try {
    const token = extractBearerOrCookieToken(request);
    const body = await request.json().catch(() => ({}));
    const saved = await upsertBookReviewApi(token, id, body);
    return NextResponse.json(saved);
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not save review.');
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
    await deleteBookReviewApi(token, id);
    return NextResponse.json({ success: true });
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not remove review.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
