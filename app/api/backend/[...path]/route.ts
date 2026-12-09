import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { API_ORIGIN } from '../../../lib/server-api';
import { hasUntrustedOrigin } from '../../../lib/request-security';

const COOKIE = 'midnight_library_session';

async function proxy(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path: segments = [] } = await context.params;
  if (!segments.length || segments.some((part) => part === '..' || part.includes('\\'))) {
    return NextResponse.json({ message: 'Invalid API path.' }, { status: 400 });
  }
  if (!['GET', 'HEAD'].includes(request.method) && hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }

  const target = new URL(\`\${API_ORIGIN}/api/\${segments.map(encodeURIComponent).join('/')}\`);
  request.nextUrl.searchParams.forEach((value, key) => target.searchParams.append(key, value));

  const headers = new Headers({ Accept: 'application/json' });
  const contentType = request.headers.get('content-type');
  if (contentType) headers.set('Content-Type', contentType);
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) headers.set('Authorization', \`Bearer \${token}\`);

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  try {
    const upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: 'no-store',
    });
    const responseBody = await upstream.arrayBuffer();
    const responseHeaders = new Headers();
    const upstreamType = upstream.headers.get('content-type');
    if (upstreamType) responseHeaders.set('Content-Type', upstreamType);
    responseHeaders.set('Cache-Control', 'no-store');
    return new NextResponse(responseBody, { status: upstream.status, headers: responseHeaders });
  } catch {
    return NextResponse.json({ message: 'The library service is temporarily unavailable.' }, { status: 503 });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;