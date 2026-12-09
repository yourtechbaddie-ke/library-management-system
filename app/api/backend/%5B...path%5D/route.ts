import { NextRequest, NextResponse } from 'next/server';
import {
  clearReadingListApi,
  createBorrowRequestApi,
  createGenreApi,
  createInventoryBookApi,
  createSpaceApi,
  createSpaceBookingApi,
  deleteBookReviewApi,
  deleteGenreApi,
  deleteInventoryBookApi,
  getBackendHealth,
  getBookApi,
  getBookChaptersApi,
  ingestPublicDomainBooksApi,
  listBookReviewsApi,
  listBookingsApi,
  listBooksApi,
  listBorrowRequestsApi,
  listGenresApi,
  listReadingListApi,
  listSpacesApi,
  removeReadingListItemApi,
  saveReadingListItemApi,
  syncOrGetUserProfile,
  toErrorResponse,
  toggleSpaceActiveApi,
  updateBookingStatusApi,
  updateBorrowRequestStatusApi,
  updateInventoryBookCopiesApi,
  upsertBookReviewApi,
} from '../../../lib/backend-service';
import { extractBearerOrCookieToken, hasUntrustedOrigin } from '../../../lib/request-security';

export const dynamic = 'force-dynamic';

async function readJsonBody(request: NextRequest) {
  return request.json().catch(() => ({}));
}

async function handleBackendRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path: segments = [] } = await context.params;
  if (!segments.length || segments.some((part) => part === '..' || part.includes('\\'))) {
    return NextResponse.json({ message: 'Invalid API path.' }, { status: 400 });
  }
  if (!['GET', 'HEAD'].includes(request.method) && hasUntrustedOrigin(request)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }

  const method = request.method.toUpperCase();
  const token = extractBearerOrCookieToken(request);
  const [resource, second, third] = segments;

  try {
    // Health
    if (resource === 'health' && segments.length === 1 && method === 'GET') {
      return NextResponse.json(await getBackendHealth(), { headers: { 'Cache-Control': 'no-store' } });
    }

    // Users profile
    if (resource === 'users' && second === 'profile' && segments.length === 2 && method === 'GET') {
      if (!token) return NextResponse.json({ message: 'Authentication required.' }, { status: 401 });
      const profile = await syncOrGetUserProfile(token);
      return NextResponse.json(profile, { headers: { 'Cache-Control': 'no-store' } });
    }

    // Books & Chapters & Reviews & Ingestion
    if (resource === 'books') {
      if (segments.length === 1 && method === 'GET') {
        const search = request.nextUrl.searchParams.get('search') ?? undefined;
        const genreId = request.nextUrl.searchParams.get('genreId') ?? undefined;
        const page = Number(request.nextUrl.searchParams.get('page') ?? '1') || 1;
        const limit = Number(request.nextUrl.searchParams.get('limit') ?? '60') || 60;
        const inventoryOnly = request.nextUrl.searchParams.get('inventoryOnly') === 'true';
        const data = await listBooksApi({ search, genreId, page, limit, inventoryOnly });
        return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
      }
      if (segments.length === 1 && method === 'POST') {
        const body = await readJsonBody(request);
        const created = await createInventoryBookApi(token, body);
        return NextResponse.json(created, { status: 201 });
      }
      if (second === 'ingest' && segments.length === 2 && method === 'POST') {
        const body = await readJsonBody(request);
        const result = await ingestPublicDomainBooksApi(token, body);
        return NextResponse.json(result, { status: 200 });
      }
      if (second && segments.length === 2) {
        if (method === 'GET') {
          const book = await getBookApi(second);
          if (!book) return NextResponse.json({ message: 'Book not found.' }, { status: 404 });
          return NextResponse.json(book, { headers: { 'Cache-Control': 'no-store' } });
        }
        if (method === 'PATCH') {
          const body = await readJsonBody(request);
          const updated = await updateInventoryBookCopiesApi(token, second, Number(body?.copies ?? 1));
          return NextResponse.json(updated);
        }
        if (method === 'DELETE') {
          await deleteInventoryBookApi(token, second);
          return NextResponse.json({ success: true });
        }
      }
      if (second && third === 'chapters' && segments.length === 3 && method === 'GET') {
        const title = request.nextUrl.searchParams.get('title')?.trim() || undefined;
        const author = request.nextUrl.searchParams.get('author')?.trim() || undefined;
        const gutenbergId = request.nextUrl.searchParams.get('gutenbergId')?.trim() || undefined;
        const fullTextUrl = request.nextUrl.searchParams.get('fullTextUrl')?.trim() || undefined;
        const chapters = await getBookChaptersApi({
          bookId: second,
          title,
          author,
          gutenbergId,
          fullTextUrl,
        });
        return NextResponse.json(chapters, { headers: { 'Cache-Control': 'no-store' } });
      }
      if (second && third === 'reviews' && segments.length === 3) {
        if (method === 'GET') {
          return NextResponse.json(await listBookReviewsApi(second), {
            headers: { 'Cache-Control': 'no-store' },
          });
        }
        if (method === 'POST' || method === 'PUT') {
          const body = await readJsonBody(request);
          const saved = await upsertBookReviewApi(token, second, body);
          return NextResponse.json(saved);
        }
        if (method === 'DELETE') {
          await deleteBookReviewApi(token, second);
          return NextResponse.json({ success: true });
        }
      }
    }

    // Reviews NestJS-compatible alias: /reviews/book/:bookId
    if (resource === 'reviews' && second === 'book' && third && segments.length === 3) {
      if (method === 'GET') {
        return NextResponse.json(await listBookReviewsApi(third), {
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      if (method === 'POST' || method === 'PUT') {
        const body = await readJsonBody(request);
        const saved = await upsertBookReviewApi(token, third, body);
        return NextResponse.json(saved);
      }
      if (method === 'DELETE') {
        await deleteBookReviewApi(token, third);
        return NextResponse.json({ success: true });
      }
    }

    // Genres
    if (resource === 'genres') {
      if (segments.length === 1 && method === 'GET') {
        const customOnly = request.nextUrl.searchParams.get('customOnly') === 'true';
        return NextResponse.json(await listGenresApi(customOnly), {
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      if (segments.length === 1 && method === 'POST') {
        const body = await readJsonBody(request);
        const created = await createGenreApi(token, body);
        return NextResponse.json(created, { status: 201 });
      }
      if (second && segments.length === 2 && method === 'DELETE') {
        await deleteGenreApi(token, second);
        return NextResponse.json({ success: true });
      }
    }

    // Spaces
    if (resource === 'spaces') {
      if (segments.length === 1 && method === 'GET') {
        const activeOnly = request.nextUrl.searchParams.get('activeOnly') !== 'false';
        return NextResponse.json(await listSpacesApi(activeOnly), {
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      if (segments.length === 1 && method === 'POST') {
        const body = await readJsonBody(request);
        const created = await createSpaceApi(token, body);
        return NextResponse.json(created, { status: 201 });
      }
      if (second && segments.length === 2 && method === 'PATCH') {
        const body = await readJsonBody(request);
        const updated = await toggleSpaceActiveApi(token, second, Boolean(body?.isActive));
        return NextResponse.json(updated);
      }
    }

    // Bookings
    if (resource === 'bookings') {
      if (segments.length === 1 && method === 'GET') {
        const scope = request.nextUrl.searchParams.get('scope') === 'all' ? 'all' : 'mine';
        return NextResponse.json(await listBookingsApi(token, scope), {
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      if (segments.length === 1 && method === 'POST') {
        const body = await readJsonBody(request);
        const created = await createSpaceBookingApi(token, body);
        return NextResponse.json(created, { status: 201 });
      }
      if (second && segments.length === 2 && method === 'PATCH') {
        const body = await readJsonBody(request);
        const updated = await updateBookingStatusApi(
          token,
          second,
          body?.status === 'CONFIRMED' ? 'CONFIRMED' : 'CANCELLED',
        );
        return NextResponse.json(updated);
      }
    }

    // Borrow Requests
    if (resource === 'borrow-requests') {
      if (segments.length === 1 && method === 'GET') {
        const scope = request.nextUrl.searchParams.get('scope') === 'all' ? 'all' : 'mine';
        return NextResponse.json(await listBorrowRequestsApi(token, scope), {
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      if (segments.length === 1 && method === 'POST') {
        const body = await readJsonBody(request);
        const created = await createBorrowRequestApi(token, body);
        return NextResponse.json(created, { status: 201 });
      }
      if (second && segments.length === 2 && method === 'PATCH') {
        const body = await readJsonBody(request);
        const updated = await updateBorrowRequestStatusApi(token, second, body?.status);
        return NextResponse.json(updated);
      }
    }

    // Reading List
    if (resource === 'reading-list') {
      if (segments.length === 1 && method === 'GET') {
        return NextResponse.json(await listReadingListApi(token), {
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      if (segments.length === 1 && method === 'POST') {
        const body = await readJsonBody(request);
        await saveReadingListItemApi(token, body);
        return NextResponse.json({ success: true }, { status: 201 });
      }
      if (segments.length === 1 && method === 'DELETE') {
        await clearReadingListApi(token);
        return NextResponse.json({ success: true });
      }
      if (second && segments.length === 2 && method === 'DELETE') {
        await removeReadingListItemApi(token, second);
        return NextResponse.json({ success: true });
      }
    }

    return NextResponse.json(
      { message: `Unknown API route: /api/backend/${segments.join('/')}` },
      { status: 404 },
    );
  } catch (cause) {
    const err = toErrorResponse(cause, 'Backend request failed.');
    return NextResponse.json({ message: err.message }, { status: err.status });
  }
}

export const GET = handleBackendRequest;
export const POST = handleBackendRequest;
export const PATCH = handleBackendRequest;
export const PUT = handleBackendRequest;
export const DELETE = handleBackendRequest;
