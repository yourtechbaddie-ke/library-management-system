import { NextRequest, NextResponse } from 'next/server';
import { toErrorResponse, updateBookingStatusApi } from '../../../lib/backend-service';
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
    const updated = await updateBookingStatusApi(
      token,
      id,
      body?.status === 'CONFIRMED' ? 'CONFIRMED' : 'CANCELLED',
    );
    return NextResponse.json(updated);
  } catch (cause) {
    const err = toErrorResponse(cause, 'Could not update booking.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
