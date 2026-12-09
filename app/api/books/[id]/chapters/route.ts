import { NextRequest, NextResponse } from 'next/server';
import { getLiveBookChapters } from '../../../../lib/live-chapters';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!/^(ol-[A-Za-z0-9_-]+|gutenberg-\d+|[A-Za-z0-9_-]{6,128})$/.test(id)) {
    return NextResponse.json({ message: 'Invalid book identifier.' }, { status: 400 });
  }

  try {
    const title = request.nextUrl.searchParams.get('title')?.trim() || undefined;
    const author = request.nextUrl.searchParams.get('author')?.trim() || undefined;
    const gutenbergId = request.nextUrl.searchParams.get('gutenbergId')?.trim() || undefined;
    const fullTextUrl = request.nextUrl.searchParams.get('fullTextUrl')?.trim() || undefined;

    const payload = await getLiveBookChapters({
      bookId: id,
      title,
      author,
      gutenbergId,
      fullTextUrl,
    });

    return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : 'Full chapters could not be retrieved for this title.';
    const status = message.includes('No open full-text public-domain edition') ? 404 : 503;
    return NextResponse.json({ message }, { status });
  }
}
