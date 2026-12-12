import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'library-management-system-web',
    timestamp: new Date().toISOString(),
  });
}
