import { NextRequest, NextResponse } from 'next/server';
import { toErrorResponse, updateBorrowRequestStatusApi } from '../../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const { id } = await context.params;
  try {
    const token = extractBearerOrCookieToken(request);
    const body = await request.json().catch(() => ({}));
    const updated = await updateBorrowRequestStatusApi(token, id, body?.status);
    return NextResponse.json(updated);
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not update borrow request.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
