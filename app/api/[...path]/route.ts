import { NextRequest, NextResponse } from 'next/server';
import {
  clearReadingListApi, createBorrowRequestApi, createGenreApi, createInventoryBookApi,
  createSpaceApi, createSpaceBookingApi, deleteBookReviewApi, deleteGenreApi,
  deleteInventoryBookApi, getBackendHealth, getBookApi, ingestPublicDomainBooksApi,
  listBookReviewsApi, listBookingsApi, listBooksApi, listBorrowRequestsApi,
  listGenresApi, listReadingListApi, listSpacesApi, removeReadingListItemApi,
  saveReadingListItemApi, syncOrGetUserProfile, toErrorResponse, toggleSpaceActiveApi,
  updateBookingStatusApi, updateBorrowRequestStatusApi, updateInventoryBookCopiesApi,
  upsertBookReviewApi,
} from '../../lib/backend-service';
import { getLiveBookChapters } from '../../lib/live-chapters';
import { firebaseSignInWithPassword, firebaseSignUpWithPassword } from '../../lib/firebase-rest';
import { buildSessionCookieConfig, extractBearerOrCookieToken, hasUntrustedOrigin, SESSION_COOKIE_NAME } from '../../lib/request-security';

export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path: string[] }> };
const noStore = { headers: { 'Cache-Control': 'no-store' } };

async function bodyOf(req: NextRequest) {
  return req.json().catch(() => ({}));
}
function fail(error: unknown, fallback: string) {
  const e = toErrorResponse(error, fallback);
  return NextResponse.json({ message: e.message }, { status: e.status });
}

async function handler(req: NextRequest, ctx: Context) {
  const { path: raw = [] } = await ctx.params;
  const path = raw[0] === 'backend' ? raw.slice(1) : raw;
  if (!path.length || path.some((p) => p === '..' || p.includes('\\'))) {
    return NextResponse.json({ message: 'Invalid API path.' }, { status: 400 });
  }
  const method = req.method.toUpperCase();
  if (!['GET', 'HEAD'].includes(method) && hasUntrustedOrigin(req)) {
    return NextResponse.json({ message: 'Cross-origin request rejected.' }, { status: 403 });
  }
  const token = extractBearerOrCookieToken(req);
  const [r, id, sub] = path;
  const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await bodyOf(req) : {};

  try {
    if (r === 'auth' && id === 'login' && method === 'POST') {
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) return NextResponse.json({ message: 'Email and password are required.' }, { status: 400 });
      const { idToken } = await firebaseSignInWithPassword(email, password);
      const user = await syncOrGetUserProfile(idToken);
      const res = NextResponse.json({ user, access_token: idToken });
      res.cookies.set(SESSION_COOKIE_NAME, idToken, buildSessionCookieConfig(req));
      return res;
    }
    if (r === 'auth' && id === 'register' && method === 'POST') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!name || !email || password.length < 8) return NextResponse.json({ message: 'Name, email, and a password of at least 8 characters are required.' }, { status: 400 });
      const { idToken } = await firebaseSignUpWithPassword(name, email, password);
      const user = await syncOrGetUserProfile(idToken);
      const res = NextResponse.json({ registered: true, authenticated: true, user, access_token: idToken });
      res.cookies.set(SESSION_COOKIE_NAME, idToken, buildSessionCookieConfig(req));
      return res;
    }
    if (r === 'auth' && id === 'session') {
      if (method === 'GET') {
        if (!token) return NextResponse.json({ user: null });
        try { return NextResponse.json({ user: await syncOrGetUserProfile(token) }, noStore); }
        catch {
          const res = NextResponse.json({ user: null });
          res.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieConfig(req, 0));
          return res;
        }
      }
      if (method === 'POST') {
        const t = typeof body.idToken === 'string' ? body.idToken : token;
        if (!t) return NextResponse.json({ message: 'Missing authentication token.' }, { status: 400 });
        const user = await syncOrGetUserProfile(t);
        const res = NextResponse.json({ user });
        res.cookies.set(SESSION_COOKIE_NAME, t, buildSessionCookieConfig(req));
        return res;
      }
    }
    if (r === 'auth' && id === 'logout' && method === 'POST') {
      const res = NextResponse.json({ success: true });
      res.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieConfig(req, 0));
      return res;
    }
    if (r === 'health' && ['GET', 'HEAD'].includes(method)) return NextResponse.json(await getBackendHealth(), noStore);
    if (r === 'users' && id === 'profile' && method === 'GET') {
      if (!token) return NextResponse.json({ message: 'Authentication required.' }, { status: 401 });
      return NextResponse.json(await syncOrGetUserProfile(token), noStore);
    }

    if (r === 'books') {
      if (path.length === 1 && method === 'GET') {
        return NextResponse.json(await listBooksApi({
          search: req.nextUrl.searchParams.get('search') ?? undefined,
          genreId: req.nextUrl.searchParams.get('genreId') ?? undefined,
          page: Number(req.nextUrl.searchParams.get('page') ?? '1') || 1,
          limit: Number(req.nextUrl.searchParams.get('limit') ?? '60') || 60,
          inventoryOnly: req.nextUrl.searchParams.get('inventoryOnly') === 'true',
        }), noStore);
      }
      if (path.length === 1 && method === 'POST') return NextResponse.json(await createInventoryBookApi(token, body), { status: 201 });
      if (id === 'ingest' && path.length === 2 && method === 'POST') return NextResponse.json(await ingestPublicDomainBooksApi(token, body));
      if (id && sub === 'chapters' && path.length === 3 && method === 'GET') {
        if (!/^(ol-[A-Za-z0-9_-]+|gutenberg-\d+|[A-Za-z0-9_-]{6,128})$/.test(id)) return NextResponse.json({ message: 'Invalid book identifier.' }, { status: 400 });
        try {
          return NextResponse.json(await getLiveBookChapters({
            bookId: id,
            title: req.nextUrl.searchParams.get('title')?.trim() || undefined,
            author: req.nextUrl.searchParams.get('author')?.trim() || undefined,
            gutenbergId: req.nextUrl.searchParams.get('gutenbergId')?.trim() || undefined,
            fullTextUrl: req.nextUrl.searchParams.get('fullTextUrl')?.trim() || undefined,
          }), noStore);
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Full chapters could not be retrieved for this title.';
          return NextResponse.json({ message }, { status: message.includes('No open full-text public-domain edition') ? 404 : 503 });
        }
      }
      if (id && sub === 'reviews' && path.length === 3) {
        if (method === 'GET') return NextResponse.json(await listBookReviewsApi(id), noStore);
        if (method === 'POST' || method === 'PUT') return NextResponse.json(await upsertBookReviewApi(token, id, body));
        if (method === 'DELETE') { await deleteBookReviewApi(token, id); return NextResponse.json({ success: true }); }
      }
      if (id && path.length === 2) {
        if (method === 'GET') {
          const book = await getBookApi(id);
          return book ? NextResponse.json(book, noStore) : NextResponse.json({ message: 'Book not found.' }, { status: 404 });
        }
        if (method === 'PATCH') return NextResponse.json(await updateInventoryBookCopiesApi(token, id, Number(body.copies ?? 1)));
        if (method === 'DELETE') { await deleteInventoryBookApi(token, id); return NextResponse.json({ success: true }); }
      }
    }
    if (r === 'reviews' && id === 'book' && sub && path.length === 3) {
      if (method === 'GET') return NextResponse.json(await listBookReviewsApi(sub), noStore);
      if (method === 'POST' || method === 'PUT') return NextResponse.json(await upsertBookReviewApi(token, sub, body));
      if (method === 'DELETE') { await deleteBookReviewApi(token, sub); return NextResponse.json({ success: true }); }
    }
    if (r === 'genres') {
      if (path.length === 1 && method === 'GET') return NextResponse.json(await listGenresApi(req.nextUrl.searchParams.get('customOnly') === 'true'), noStore);
      if (path.length === 1 && method === 'POST') return NextResponse.json(await createGenreApi(token, body), { status: 201 });
      if (id && path.length === 2 && method === 'DELETE') { await deleteGenreApi(token, id); return NextResponse.json({ success: true }); }
    }
    if (r === 'spaces') {
      if (path.length === 1 && method === 'GET') return NextResponse.json(await listSpacesApi(req.nextUrl.searchParams.get('activeOnly') !== 'false'), noStore);
      if (path.length === 1 && method === 'POST') return NextResponse.json(await createSpaceApi(token, body), { status: 201 });
      if (id && path.length === 2 && method === 'PATCH') return NextResponse.json(await toggleSpaceActiveApi(token, id, Boolean(body.isActive)));
    }
    if (r === 'bookings') {
      if (path.length === 1 && method === 'GET') return NextResponse.json(await listBookingsApi(token, req.nextUrl.searchParams.get('scope') === 'all' ? 'all' : 'mine'), noStore);
      if (path.length === 1 && method === 'POST') return NextResponse.json(await createSpaceBookingApi(token, body), { status: 201 });
      if (id && path.length === 2 && method === 'PATCH') return NextResponse.json(await updateBookingStatusApi(token, id, body.status === 'CONFIRMED' ? 'CONFIRMED' : 'CANCELLED'));
    }
    if (r === 'borrow-requests') {
      if (path.length === 1 && method === 'GET') return NextResponse.json(await listBorrowRequestsApi(token, req.nextUrl.searchParams.get('scope') === 'all' ? 'all' : 'mine'), noStore);
      if (path.length === 1 && method === 'POST') return NextResponse.json(await createBorrowRequestApi(token, body), { status: 201 });
      if (id && path.length === 2 && method === 'PATCH') return NextResponse.json(await updateBorrowRequestStatusApi(token, id, body.status));
    }
    if (r === 'reading-list') {
      if (path.length === 1 && method === 'GET') return NextResponse.json(await listReadingListApi(token), noStore);
      if (path.length === 1 && method === 'POST') { await saveReadingListItemApi(token, body); return NextResponse.json({ success: true }, { status: 201 }); }
      if (path.length === 1 && method === 'DELETE') { await clearReadingListApi(token); return NextResponse.json({ success: true }); }
      if (id && path.length === 2 && method === 'DELETE') { await removeReadingListItemApi(token, id); return NextResponse.json({ success: true }); }
    }
    return NextResponse.json({ message: `Unknown API route: /api/${path.join('/')}` }, { status: 404 });
  } catch (error) {
    return fail(error, 'Backend request failed.');
  }
}

export const GET = handler;
export const HEAD = handler;
export const POST = handler;
export const PATCH = handler;
export const PUT = handler;
export const DELETE = handler;
