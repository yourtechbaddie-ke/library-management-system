import { NextRequest, NextResponse } from 'next/server';
import { ingestPublicDomainBooksApi, toErrorResponse } from '../../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../../lib/request-security';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  try {
    const token = extractBearerOrCookieToken(request);
    const body = await request.json().catch(() => ({}));
    const result = await ingestPublicDomainBooksApi(token, body);
    return NextResponse.json(result);
  } catch (cause) {
    const err = toErrorResponse(cause, 'Live ingestion failed.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}
