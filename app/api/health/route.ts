import { NextResponse } from 'next/server';
import { getBackendHealth } from '../../lib/backend-service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const health = await getBackendHealth();
  return NextResponse.json(health, { headers: { 'Cache-Control': 'no-store' } });
}
