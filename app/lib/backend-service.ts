import { randomUUID } from 'crypto';
import {
  BackendHttpError,
  encodeFirestoreFields,
  firestoreCommit,
  firestoreDocName,
  firestoreGetDoc,
  firestoreRunQuery,
  type FirestoreWrite,
  verifyFirebaseIdToken,
} from './firebase-rest';
import { getLiveBookById, getLiveGenres, searchLivePublicDomainBooks } from './live-catalog';
import { getLiveBookChapters } from './live-chapters';
import type {
  Book,
  BorrowRequestRecord,
  Genre,
  Review,
  ReviewResponse,
  Space,
  SpaceBooking,
  User,
} from './types';

export const BOOTSTRAPPED_LIBRARIAN_EMAIL = 'muhatiaregina68@gmail.com';
const FINE_RATE_PER_DAY = Number(process.env.BORROW_FINE_RATE_PER_DAY ?? '50') || 50;

function isValidId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function assertValidId(id: string, label = 'identifier'): string {
  if (!isValidId(id)) {
    throw new BackendHttpError(`Invalid ${label}.`, 400);
  }
  return id;
}

export function calculateBorrowFine(
  dueDate: Date,
  returnDate: Date,
  ratePerDay = FINE_RATE_PER_DAY,
): number {
  const dueUtc = Date.UTC(dueDate.getUTCFullYear(), dueDate.getUTCMonth(), dueDate.getUTCDate());
  const returnUtc = Date.UTC(
    returnDate.getUTCFullYear(),
    returnDate.getUTCMonth(),
    returnDate.getUTCDate(),
  );
  const overdueDays = Math.max(0, Math.floor((returnUtc - dueUtc) / 86_400_000));
  return Number((overdueDays * ratePerDay).toFixed(2));
}

export function intervalsOverlap(
  requestStart: string,
  requestEnd: string,
  existingStart: string,
  existingEnd: string,
): boolean {
  return (
    new Date(existingStart).getTime() < new Date(requestEnd).getTime() &&
    new Date(existingEnd).getTime() > new Date(requestStart).getTime()
  );
}

export async function getBackendHealth() {
  let databaseConnected = false;
  try {
    await firestoreRunQuery({
      from: [{ collectionId: 'spaces' }],
      limit: 1,
    });
    databaseConnected = true;
  } catch {
    databaseConnected = false;
  }

  return {
    status: databaseConnected ? 'ok' : 'degraded',
    database: databaseConnected ? 'connected' : 'unavailable',
    catalogSource: 'Open Library Public Domain + Library Inventory',
    timestamp: new Date().toISOString(),
  };
}

export async function syncOrGetUserProfile(idToken: string): Promise<User> {
  const identity = await verifyFirebaseIdToken(idToken);
  const userPath = `users/${identity.uid}`;
  const isBootstrap = identity.email === BOOTSTRAPPED_LIBRARIAN_EMAIL && identity.emailVerified;
  const displayName = (identity.displayName || identity.email.split('@')[0] || 'Library Member')
    .trim()
    .slice(0, 120);
  const email = identity.email.trim().slice(0, 200);

  const existing = await firestoreGetDoc(userPath, idToken);
  if (!existing) {
    const role: 'PATRON' | 'LIBRARIAN' = isBootstrap ? 'LIBRARIAN' : 'PATRON';
    await firestoreCommit(
      [
        {
          update: {
            name: firestoreDocName(userPath),
            fields: encodeFirestoreFields({
              uid: identity.uid,
              name: displayName,
              email,
              role,
            }),
          },
          currentDocument: { exists: false },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ],
      idToken,
    );
    return { id: identity.uid, name: displayName, email, role };
  }

  const currentRole = existing.role === 'LIBRARIAN' ? 'LIBRARIAN' : 'PATRON';
  const targetRole: 'PATRON' | 'LIBRARIAN' =
    currentRole === 'LIBRARIAN' || isBootstrap ? 'LIBRARIAN' : 'PATRON';

  const needsRoleUpgrade = targetRole === 'LIBRARIAN' && currentRole !== 'LIBRARIAN';
  const needsProfileUpdate =
    String(existing.name ?? '') !== displayName || String(existing.email ?? '') !== email;

  if (needsRoleUpgrade || needsProfileUpdate) {
    const updateMask = needsRoleUpgrade
      ? ['name', 'email', 'role', 'updatedAt']
      : ['name', 'email', 'updatedAt'];
    await firestoreCommit(
      [
        {
          update: {
            name: firestoreDocName(userPath),
            fields: encodeFirestoreFields(
              needsRoleUpgrade
                ? { name: displayName, email, role: targetRole }
                : { name: displayName, email },
            ),
          },
          updateMask: { fieldPaths: updateMask },
          currentDocument: { exists: true },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      idToken,
    );
  }

  return { id: identity.uid, name: displayName, email, role: targetRole };
}

async function requireAuthenticatedUser(idToken: string | null): Promise<User> {
  if (!idToken) throw new BackendHttpError('Authentication required.', 401);
  return syncOrGetUserProfile(idToken);
}

async function requireLibrarian(idToken: string | null): Promise<User> {
  const user = await requireAuthenticatedUser(idToken);
  if (user.role !== 'LIBRARIAN') {
    throw new BackendHttpError('Librarian permissions are required for this action.', 403);
  }
  return user;
}

// --- Books & Live Catalogue ---

function mapInventoryDoc(raw: Record<string, unknown>): Book {
  const genreName =
    typeof raw.genreName === 'string' && raw.genreName ? raw.genreName : 'Library Collection';
  return {
    id: String(raw.id),
    title: String(raw.title ?? 'Untitled'),
    author: String(raw.author ?? 'Unknown author'),
    isbn: raw.isbn ? String(raw.isbn) : null,
    publishedYear: typeof raw.publishedYear === 'number' ? raw.publishedYear : null,
    copies: typeof raw.copies === 'number' ? raw.copies : 1,
    availableCopies:
      typeof raw.availableCopies === 'number' ? raw.availableCopies : Number(raw.copies ?? 1),
    genreId: raw.genreId ? String(raw.genreId) : genreName,
    genre: {
      id: raw.genreId ? String(raw.genreId) : genreName,
      name: genreName,
      source: 'Library Inventory',
    },
    description: raw.description ? String(raw.description) : null,
    ebookUrl: raw.ebookUrl ? String(raw.ebookUrl) : null,
    coverUrl: raw.coverUrl ? String(raw.coverUrl) : null,
    rightsStatus: raw.rightsStatus ? String(raw.rightsStatus) : 'LIBRARY_INVENTORY',
    publicDomainCandidate: Boolean(raw.publicDomainCandidate),
    digitalAccess: Boolean(raw.digitalAccess),
    languages: Array.isArray(raw.languages) ? raw.languages.map(String) : ['eng'],
    source: String(raw.source ?? 'Library Inventory'),
  };
}

export async function listInventoryBooksApi(): Promise<Book[]> {
  const docs = await firestoreRunQuery({
    from: [{ collectionId: 'books' }],
    orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
    limit: 250,
  });
  return docs.map(mapInventoryDoc);
}

export async function listBooksApi(params: {
  search?: string;
  genreId?: string;
  page?: number;
  limit?: number;
  inventoryOnly?: boolean;
}) {
  if (params.inventoryOnly) {
    const data = await listInventoryBooksApi();
    return {
      data,
      meta: {
        total: data.length,
        page: 1,
        limit: data.length || 50,
        totalPages: 1,
        hasMore: false,
        source: 'Library Inventory',
        inventoryCount: data.length,
      },
    };
  }
  return searchLivePublicDomainBooks(params);
}

export async function getBookApi(id: string) {
  return getLiveBookById(id);
}

export async function getBookChaptersApi(params: {
  bookId: string;
  title?: string;
  author?: string;
  gutenbergId?: string | null;
  fullTextUrl?: string | null;
}) {
  return getLiveBookChapters(params);
}

export async function createInventoryBookApi(
  idToken: string | null,
  input: {
    title: string;
    author: string;
    isbn?: string;
    publishedYear?: number | null;
    copies?: number;
    genreId?: string;
    genreName?: string;
    description?: string;
  },
): Promise<Book> {
  const user = await requireLibrarian(idToken);
  const title = input.title?.trim().slice(0, 255);
  const author = input.author?.trim().slice(0, 255);
  if (!title || !author) {
    throw new BackendHttpError('Book title and author are required.', 400);
  }

  const id = randomUUID();
  const copies = Math.max(0, Math.min(10000, Math.trunc(Number(input.copies ?? 1))));
  const genreName = (input.genreName || input.genreId || 'Library Collection').trim().slice(0, 128);
  const publishedYear =
    typeof input.publishedYear === 'number' && Number.isFinite(input.publishedYear)
      ? Math.max(0, Math.min(2100, Math.trunc(input.publishedYear)))
      : null;

  const docFields = {
    title,
    author,
    isbn: input.isbn?.trim() ? input.isbn.trim().slice(0, 32) : null,
    publishedYear,
    copies,
    availableCopies: copies,
    genreId: input.genreId?.trim() ? input.genreId.trim().slice(0, 128) : null,
    genreName,
    description: input.description?.trim() ? input.description.trim().slice(0, 2000) : null,
    ebookUrl: null,
    coverUrl: null,
    rightsStatus: 'LIBRARY_INVENTORY',
    publicDomainCandidate: false,
    digitalAccess: false,
    languages: ['eng'],
    source: 'LIBRARIAN_CATALOGUE',
    createdBy: user.id,
  };

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`books/${id}`),
          fields: encodeFirestoreFields(docFields),
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
    ],
    idToken!,
  );

  return {
    id,
    title: docFields.title,
    author: docFields.author,
    isbn: docFields.isbn,
    publishedYear: docFields.publishedYear,
    copies: docFields.copies,
    availableCopies: docFields.availableCopies,
    genreId: docFields.genreId ?? genreName,
    genre: { id: docFields.genreId ?? genreName, name: genreName, source: 'Library Inventory' },
    description: docFields.description,
    rightsStatus: docFields.rightsStatus,
    publicDomainCandidate: false,
    digitalAccess: false,
    languages: docFields.languages,
    source: docFields.source,
  };
}

export async function updateInventoryBookCopiesApi(
  idToken: string | null,
  bookId: string,
  copies: number,
): Promise<{ id: string; copies: number; availableCopies: number }> {
  await requireLibrarian(idToken);
  assertValidId(bookId, 'book ID');
  const safeCopies = Math.max(0, Math.min(10000, Math.trunc(Number(copies))));

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`books/${bookId}`),
          fields: encodeFirestoreFields({
            copies: safeCopies,
            availableCopies: safeCopies,
          }),
        },
        updateMask: { fieldPaths: ['copies', 'availableCopies', 'updatedAt'] },
        currentDocument: { exists: true },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
    idToken!,
  );

  return { id: bookId, copies: safeCopies, availableCopies: safeCopies };
}

export async function deleteInventoryBookApi(idToken: string | null, bookId: string): Promise<void> {
  await requireLibrarian(idToken);
  assertValidId(bookId, 'book ID');
  await firestoreCommit(
    [{ delete: firestoreDocName(`books/${bookId}`) }],
    idToken!,
  );
}

export async function ingestPublicDomainBooksApi(
  idToken: string | null,
  options?: { targetCount?: number; search?: string; defaultCopies?: number },
): Promise<{ fetched: number; created: number; skipped: number; totalInventory: number }> {
  const user = await requireLibrarian(idToken);
  const targetCount = Math.max(50, Math.min(120, Math.trunc(Number(options?.targetCount ?? 60))));
  const defaultCopies = Math.max(1, Math.min(100, Math.trunc(Number(options?.defaultCopies ?? 2))));
  const search = options?.search?.trim() || undefined;

  const existingDocs = await firestoreRunQuery({
    from: [{ collectionId: 'books' }],
    limit: 500,
  });
  const existingIds = new Set(existingDocs.map((d) => String(d.id)));

  const collected: Book[] = [];
  const seenFetchIds = new Set<string>();

  for (let page = 1; page <= 4 && collected.length < targetCount; page++) {
    const res = await searchLivePublicDomainBooks({
      page,
      limit: Math.min(80, Math.max(60, targetCount)),
      search,
    });
    for (const book of res.data) {
      if (
        !book?.id ||
        !isValidId(book.id) ||
        !book.title?.trim() ||
        !book.author?.trim() ||
        !book.publicDomainCandidate
      ) {
        continue;
      }
      if (seenFetchIds.has(book.id)) continue;
      seenFetchIds.add(book.id);
      collected.push(book);
      if (collected.length >= targetCount) break;
    }
    if (!res.meta.hasMore || res.data.length === 0) break;
  }

  if (collected.length === 0) {
    throw new BackendHttpError(
      'No copyright-free books were returned from the live public API for that query.',
      404,
    );
  }

  const toCreate = collected.filter((b) => !existingIds.has(b.id));
  const skipped = collected.length - toCreate.length;
  let created = 0;

  for (let i = 0; i < toCreate.length; i += 25) {
    const slice = toCreate.slice(i, i + 25);
    const writes: FirestoreWrite[] = slice.map((book) => {
      const genreName = (book.genre?.name || 'Classic Literature').trim().slice(0, 128);
      const rawYear =
        typeof book.publishedYear === 'number' && Number.isFinite(book.publishedYear)
          ? Math.max(0, Math.min(2100, Math.trunc(book.publishedYear)))
          : null;
      const langs = (book.languages?.length ? book.languages : ['eng'])
        .map((l) => String(l).trim().slice(0, 32))
        .filter(Boolean)
        .slice(0, 20);

      return {
        update: {
          name: firestoreDocName(`books/${book.id}`),
          fields: encodeFirestoreFields({
            title: book.title.trim().slice(0, 255),
            author: book.author.trim().slice(0, 255),
            isbn: book.isbn ? book.isbn.trim().slice(0, 32) : null,
            publishedYear: rawYear,
            copies: defaultCopies,
            availableCopies: defaultCopies,
            genreId: genreName,
            genreName,
            description: book.description ? book.description.trim().slice(0, 2000) : null,
            ebookUrl: book.ebookUrl ? book.ebookUrl.trim().slice(0, 500) : null,
            coverUrl: book.coverUrl ? book.coverUrl.trim().slice(0, 500) : null,
            rightsStatus: 'PUBLIC_DOMAIN_CANDIDATE',
            publicDomainCandidate: true,
            digitalAccess: true,
            languages: langs.length ? langs : ['eng'],
            source: 'Open Library Ingestion',
            createdBy: user.id,
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      };
    });

    await firestoreCommit(writes, idToken!);
    created += slice.length;
  }

  return {
    fetched: collected.length,
    created,
    skipped,
    totalInventory: existingIds.size + created,
  };
}

// --- Genres ---

export async function listGenresApi(customOnly = false): Promise<Genre[]> {
  if (!customOnly) {
    return getLiveGenres();
  }
  const docs = await firestoreRunQuery({
    from: [{ collectionId: 'genres' }],
    orderBy: [{ field: { fieldPath: 'name' }, direction: 'ASCENDING' }],
    limit: 100,
  });
  return docs.map((d) => ({
    id: String(d.id),
    name: String(d.name ?? d.id),
    description: d.description ? String(d.description) : null,
    source: String(d.source ?? 'Library'),
  }));
}

export async function createGenreApi(
  idToken: string | null,
  input: { name: string; description?: string },
): Promise<Genre> {
  await requireLibrarian(idToken);
  const cleanName = input.name?.trim().slice(0, 120);
  if (!cleanName) throw new BackendHttpError('Subject name is required.', 400);

  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `genre-${Date.now()}`;
  const id = slug.slice(0, 100);
  const existing = await firestoreGetDoc(`genres/${id}`);
  if (existing) throw new BackendHttpError('That subject label already exists.', 409);

  const description = input.description?.trim() ? input.description.trim().slice(0, 500) : null;
  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`genres/${id}`),
          fields: encodeFirestoreFields({
            name: cleanName,
            description,
            source: 'Library',
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
    idToken!,
  );

  return { id, name: cleanName, description, source: 'Library' };
}

export async function deleteGenreApi(idToken: string | null, genreId: string): Promise<void> {
  await requireLibrarian(idToken);
  assertValidId(genreId, 'genre ID');
  await firestoreCommit([{ delete: firestoreDocName(`genres/${genreId}`) }], idToken!);
}

// --- Study Spaces & Transactional Bookings ---

export async function listSpacesApi(activeOnly = true): Promise<Space[]> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: 'spaces' }],
    limit: 50,
  };
  if (activeOnly) {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: 'isActive' },
        op: 'EQUAL',
        value: { booleanValue: true },
      },
    };
  }
  const docs = await firestoreRunQuery(structuredQuery);
  return docs
    .map((d) => ({
      id: String(d.id),
      name: String(d.name ?? 'Study Space'),
      description: d.description ? String(d.description) : null,
      capacity: Number(d.capacity ?? 1),
      location: d.location ? String(d.location) : null,
      isActive: Boolean(d.isActive ?? true),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createSpaceApi(
  idToken: string | null,
  input: { name: string; description?: string; capacity: number; location?: string },
): Promise<Space> {
  await requireLibrarian(idToken);
  const name = input.name?.trim().slice(0, 100);
  if (!name) throw new BackendHttpError('Study space name is required.', 400);

  const id = randomUUID();
  const capacity = Math.max(1, Math.min(500, Math.trunc(Number(input.capacity || 1))));
  const description = input.description?.trim() ? input.description.trim().slice(0, 500) : null;
  const location = input.location?.trim() ? input.location.trim().slice(0, 160) : null;

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`spaces/${id}`),
          fields: encodeFirestoreFields({
            name,
            description,
            capacity,
            location,
            isActive: true,
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
    ],
    idToken!,
  );

  return { id, name, description, capacity, location, isActive: true };
}

export async function toggleSpaceActiveApi(
  idToken: string | null,
  spaceId: string,
  isActive: boolean,
): Promise<{ id: string; isActive: boolean }> {
  await requireLibrarian(idToken);
  assertValidId(spaceId, 'space ID');
  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`spaces/${spaceId}`),
          fields: encodeFirestoreFields({ isActive: Boolean(isActive) }),
        },
        updateMask: { fieldPaths: ['isActive', 'updatedAt'] },
        currentDocument: { exists: true },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
    idToken!,
  );
  return { id: spaceId, isActive: Boolean(isActive) };
}

function mapBookingDoc(data: Record<string, unknown>, includeUser = false): SpaceBooking {
  const spaceId = String(data.spaceId ?? '');
  const spaceName = String(data.spaceName ?? 'Study Space');
  const spaceLocation = data.spaceLocation ? String(data.spaceLocation) : null;
  return {
    id: String(data.id),
    userId: String(data.userId ?? ''),
    userName: String(data.userName ?? 'Member'),
    spaceId,
    spaceName,
    spaceLocation,
    startAt: String(data.startAt ?? ''),
    endAt: String(data.endAt ?? ''),
    status: String(data.status ?? 'CONFIRMED'),
    purpose: data.purpose ? String(data.purpose) : null,
    ...(includeUser
      ? { user: { id: String(data.userId ?? ''), name: String(data.userName ?? 'Member') } }
      : {}),
    space: { id: spaceId, name: spaceName, location: spaceLocation },
  };
}

export async function listBookingsApi(
  idToken: string | null,
  scope: 'mine' | 'all' = 'mine',
): Promise<SpaceBooking[]> {
  const user = await requireAuthenticatedUser(idToken);
  if (scope === 'all') {
    if (user.role !== 'LIBRARIAN') {
      throw new BackendHttpError('Librarian permissions are required to list all bookings.', 403);
    }
    const docs = await firestoreRunQuery(
      {
        from: [{ collectionId: 'bookings' }],
        orderBy: [{ field: { fieldPath: 'startAt' }, direction: 'DESCENDING' }],
        limit: 100,
      },
      idToken,
    );
    return docs.map((d) => mapBookingDoc(d, true));
  }

  const docs = await firestoreRunQuery(
    {
      from: [{ collectionId: 'bookings' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'userId' },
          op: 'EQUAL',
          value: { stringValue: user.id },
        },
      },
      limit: 100,
    },
    idToken,
  );
  return docs
    .map((d) => mapBookingDoc(d, false))
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime());
}

export async function createSpaceBookingApi(
  idToken: string | null,
  input: { spaceId: string; startAt: string; endAt: string; purpose?: string },
): Promise<SpaceBooking> {
  const user = await requireAuthenticatedUser(idToken);
  const spaceId = assertValidId(input.spaceId, 'space ID');

  const start = new Date(input.startAt);
  const end = new Date(input.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new BackendHttpError('Choose a valid end time later than the start time.', 400);
  }
  const startIso = start.toISOString();
  const endIso = end.toISOString();

  const spaceDoc = await firestoreGetDoc(`spaces/${spaceId}`, idToken);
  if (!spaceDoc || !spaceDoc.isActive) {
    throw new BackendHttpError('This study space is unavailable or inactive.', 404);
  }

  const slots = await firestoreRunQuery(
    {
      from: [{ collectionId: 'spaceSlots' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'status' },
          op: 'IN',
          value: { arrayValue: { values: [{ stringValue: 'PENDING' }, { stringValue: 'CONFIRMED' }] } },
        },
      },
      limit: 200,
    },
    idToken,
  );

  const hasConflict = slots.some(
    (slot) =>
      slot.spaceId === spaceId &&
      intervalsOverlap(startIso, endIso, String(slot.startAt), String(slot.endAt)),
  );
  if (hasConflict) {
    throw new BackendHttpError(
      'The requested study space is already reserved during this time slot.',
      409,
    );
  }

  const bookingId = randomUUID();
  const spaceName = String(spaceDoc.name ?? 'Study Space').slice(0, 100);
  const spaceLocation = spaceDoc.location ? String(spaceDoc.location).slice(0, 160) : null;
  const purpose = input.purpose?.trim() ? input.purpose.trim().slice(0, 500) : 'Quiet study';

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`bookings/${bookingId}`),
          fields: encodeFirestoreFields({
            userId: user.id,
            userName: user.name.slice(0, 120),
            spaceId,
            spaceName,
            spaceLocation,
            startAt: startIso,
            endAt: endIso,
            purpose,
            status: 'CONFIRMED',
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
      {
        update: {
          name: firestoreDocName(`spaceSlots/${bookingId}`),
          fields: encodeFirestoreFields({
            userId: user.id,
            spaceId,
            startAt: startIso,
            endAt: endIso,
            status: 'CONFIRMED',
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
    ],
    idToken!,
  );

  return {
    id: bookingId,
    userId: user.id,
    userName: user.name,
    spaceId,
    spaceName,
    spaceLocation,
    startAt: startIso,
    endAt: endIso,
    purpose,
    status: 'CONFIRMED',
    space: { id: spaceId, name: spaceName, location: spaceLocation },
  };
}

export async function updateBookingStatusApi(
  idToken: string | null,
  bookingId: string,
  status: 'CONFIRMED' | 'CANCELLED',
): Promise<{ id: string; status: string }> {
  await requireAuthenticatedUser(idToken);
  assertValidId(bookingId, 'booking ID');

  const existing = await firestoreGetDoc(`bookings/${bookingId}`, idToken);
  if (!existing) throw new BackendHttpError('Booking not found.', 404);
  if (existing.status === 'CANCELLED') {
    throw new BackendHttpError('Booking is already cancelled.', 409);
  }

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`bookings/${bookingId}`),
          fields: encodeFirestoreFields({ status }),
        },
        updateMask: { fieldPaths: ['status', 'updatedAt'] },
        currentDocument: { exists: true },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
      },
      {
        update: {
          name: firestoreDocName(`spaceSlots/${bookingId}`),
          fields: encodeFirestoreFields({ status }),
        },
        updateMask: { fieldPaths: ['status', 'updatedAt'] },
        currentDocument: { exists: true },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
    idToken!,
  );

  return { id: bookingId, status };
}

// --- Borrow Requests ---

function mapBorrowDoc(data: Record<string, unknown>, includeUser = false): BorrowRequestRecord {
  const title = String(data.bookTitle ?? 'Published book');
  const author = String(data.bookAuthor ?? 'Author details unavailable');
  const ebookUrl = data.bookEbookUrl ? String(data.bookEbookUrl) : null;
  return {
    id: String(data.id),
    userId: String(data.userId ?? ''),
    userName: String(data.userName ?? 'Member'),
    bookId: String(data.bookId ?? ''),
    bookTitle: title,
    bookAuthor: author,
    bookSource: data.bookSource ? String(data.bookSource) : null,
    bookEbookUrl: ebookUrl,
    status: String(data.status ?? 'REQUESTED'),
    requestedAt: String(data.requestedAt ?? new Date().toISOString()),
    dueDate: data.dueDate ? String(data.dueDate) : null,
    returnedAt: data.returnedAt ? String(data.returnedAt) : null,
    fineAmount: Number(data.fineAmount ?? 0),
    ...(includeUser
      ? { user: { id: String(data.userId ?? ''), name: String(data.userName ?? 'Member') } }
      : {}),
    book: { title, author, ebookUrl },
  };
}

export async function listBorrowRequestsApi(
  idToken: string | null,
  scope: 'mine' | 'all' = 'mine',
): Promise<BorrowRequestRecord[]> {
  const user = await requireAuthenticatedUser(idToken);
  if (scope === 'all') {
    if (user.role !== 'LIBRARIAN') {
      throw new BackendHttpError(
        'Librarian permissions are required to view all borrow requests.',
        403,
      );
    }
    const docs = await firestoreRunQuery(
      {
        from: [{ collectionId: 'borrowRequests' }],
        orderBy: [{ field: { fieldPath: 'requestedAt' }, direction: 'DESCENDING' }],
        limit: 100,
      },
      idToken,
    );
    return docs.map((d) => mapBorrowDoc(d, true));
  }

  const docs = await firestoreRunQuery(
    {
      from: [{ collectionId: 'borrowRequests' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'userId' },
          op: 'EQUAL',
          value: { stringValue: user.id },
        },
      },
      limit: 100,
    },
    idToken,
  );
  return docs
    .map((d) => mapBorrowDoc(d, false))
    .sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());
}

export async function createBorrowRequestApi(
  idToken: string | null,
  input: {
    bookId: string;
    bookTitle?: string;
    bookAuthor?: string;
    bookSource?: string | null;
    bookEbookUrl?: string | null;
  },
): Promise<BorrowRequestRecord> {
  const user = await requireAuthenticatedUser(idToken);
  const bookId = assertValidId(input.bookId, 'book ID');

  let bookTitle = input.bookTitle?.trim() || '';
  let bookAuthor = input.bookAuthor?.trim() || '';
  let bookSource = input.bookSource ?? null;
  let bookEbookUrl = input.bookEbookUrl ?? null;

  if (!bookTitle || !bookAuthor) {
    const resolved = await getLiveBookById(bookId).catch(() => null);
    if (!resolved) throw new BackendHttpError('Book details are required to submit a request.', 404);
    bookTitle = bookTitle || resolved.title;
    bookAuthor = bookAuthor || resolved.author;
    bookSource = bookSource ?? resolved.source ?? null;
    bookEbookUrl = bookEbookUrl ?? resolved.ebookUrl ?? null;
  }

  const existing = await firestoreRunQuery(
    {
      from: [{ collectionId: 'borrowRequests' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'userId' },
          op: 'EQUAL',
          value: { stringValue: user.id },
        },
      },
      limit: 50,
    },
    idToken,
  );

  const duplicate = existing.some(
    (d) =>
      d.bookId === bookId &&
      ['REQUESTED', 'APPROVED', 'BORROWED'].includes(String(d.status)),
  );
  if (duplicate) {
    throw new BackendHttpError('You already have an active request for this title.', 409);
  }

  const id = randomUUID();
  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`borrowRequests/${id}`),
          fields: encodeFirestoreFields({
            userId: user.id,
            userName: user.name.slice(0, 120),
            bookId,
            bookTitle: bookTitle.slice(0, 255),
            bookAuthor: bookAuthor.slice(0, 255),
            bookSource: bookSource ? String(bookSource).slice(0, 120) : null,
            bookEbookUrl: bookEbookUrl ? String(bookEbookUrl).slice(0, 500) : null,
            status: 'REQUESTED',
            dueDate: null,
            returnedAt: null,
            fineAmount: 0,
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'requestedAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
    ],
    idToken!,
  );

  return {
    id,
    userId: user.id,
    userName: user.name,
    bookId,
    bookTitle,
    bookAuthor,
    bookSource,
    bookEbookUrl,
    status: 'REQUESTED',
    requestedAt: new Date().toISOString(),
    dueDate: null,
    returnedAt: null,
    fineAmount: 0,
    book: { title: bookTitle, author: bookAuthor, ebookUrl: bookEbookUrl },
  };
}

export async function updateBorrowRequestStatusApi(
  idToken: string | null,
  requestId: string,
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'BORROWED' | 'RETURNED',
): Promise<{ id: string; status: string; dueDate?: string | null; returnedAt?: string | null; fineAmount?: number }> {
  await requireLibrarian(idToken);
  assertValidId(requestId, 'borrow request ID');

  const validStatuses = ['REQUESTED', 'APPROVED', 'REJECTED', 'BORROWED', 'RETURNED'];
  if (!validStatuses.includes(status)) {
    throw new BackendHttpError('Invalid borrow request status.', 400);
  }

  const existing = await firestoreGetDoc(`borrowRequests/${requestId}`, idToken);
  if (!existing) throw new BackendHttpError('Borrow request not found.', 404);

  const updateObj: Record<string, unknown> = { status };
  const updateMask = ['status', 'updatedAt'];

  if ((status === 'APPROVED' || status === 'BORROWED') && !existing.dueDate) {
    const due = new Date();
    due.setUTCDate(due.getUTCDate() + 14);
    updateObj.dueDate = due.toISOString();
    updateMask.push('dueDate');
  }

  if (status === 'RETURNED') {
    const returnedAt = new Date();
    const dueDate = existing.dueDate ? new Date(String(existing.dueDate)) : new Date();
    updateObj.returnedAt = returnedAt.toISOString();
    updateObj.fineAmount = existing.dueDate ? calculateBorrowFine(dueDate, returnedAt) : 0;
    updateMask.push('returnedAt', 'fineAmount');
  }

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(`borrowRequests/${requestId}`),
          fields: encodeFirestoreFields(updateObj),
        },
        updateMask: { fieldPaths: updateMask },
        currentDocument: { exists: true },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
    idToken!,
  );

  return {
    id: requestId,
    status,
    dueDate: (updateObj.dueDate as string | undefined) ?? (existing.dueDate as string | null) ?? null,
    returnedAt: (updateObj.returnedAt as string | undefined) ?? null,
    fineAmount:
      typeof updateObj.fineAmount === 'number'
        ? updateObj.fineAmount
        : Number(existing.fineAmount ?? 0),
  };
}

// --- Reviews ---

export async function listBookReviewsApi(bookId: string): Promise<ReviewResponse> {
  assertValidId(bookId, 'book ID');
  const docs = await firestoreRunQuery({
    from: [{ collectionId: 'reviews' }],
    where: {
      fieldFilter: {
        field: { fieldPath: 'bookId' },
        op: 'EQUAL',
        value: { stringValue: bookId },
      },
    },
    limit: 100,
  });

  const reviews: Review[] = docs
    .map((data) => ({
      id: String(data.id),
      bookId: String(data.bookId),
      rating: Number(data.rating ?? 5),
      comment: data.comment ? String(data.comment) : '',
      createdAt: String(data.createdAt ?? new Date().toISOString()),
      updatedAt: String(data.updatedAt ?? new Date().toISOString()),
      user: {
        id: String(data.userId),
        name: String(data.userName ?? 'Library reader'),
      },
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const totalReviews = reviews.length;
  const averageRating = totalReviews
    ? Number((reviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(2))
    : 0;

  return { data: reviews, summary: { averageRating, totalReviews } };
}

export async function upsertBookReviewApi(
  idToken: string | null,
  bookId: string,
  input: { rating: number; comment?: string },
): Promise<Review> {
  const user = await requireAuthenticatedUser(idToken);
  assertValidId(bookId, 'book ID');

  const safeRating = Math.max(1, Math.min(5, Math.trunc(Number(input.rating))));
  if (!Number.isFinite(safeRating)) throw new BackendHttpError('Rating must be 1 to 5.', 400);

  const safeComment = String(input.comment ?? '').trim().slice(0, 1200);
  const userName = user.name.slice(0, 120);
  const reviewId = `${bookId}__${user.id}`;
  const reviewPath = `reviews/${reviewId}`;

  const existing = await firestoreGetDoc(reviewPath, idToken);
  if (existing) {
    await firestoreCommit(
      [
        {
          update: {
            name: firestoreDocName(reviewPath),
            fields: encodeFirestoreFields({
              userName,
              rating: safeRating,
              comment: safeComment,
            }),
          },
          updateMask: { fieldPaths: ['userName', 'rating', 'comment', 'updatedAt'] },
          currentDocument: { exists: true },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
      idToken!,
    );
    return {
      id: reviewId,
      bookId,
      rating: safeRating,
      comment: safeComment,
      createdAt: String(existing.createdAt ?? new Date().toISOString()),
      updatedAt: new Date().toISOString(),
      user: { id: user.id, name: userName },
    };
  }

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(reviewPath),
          fields: encodeFirestoreFields({
            bookId,
            userId: user.id,
            userName,
            rating: safeRating,
            comment: safeComment,
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
      },
    ],
    idToken!,
  );

  return {
    id: reviewId,
    bookId,
    rating: safeRating,
    comment: safeComment,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    user: { id: user.id, name: userName },
  };
}

export async function deleteBookReviewApi(idToken: string | null, bookId: string): Promise<void> {
  const user = await requireAuthenticatedUser(idToken);
  assertValidId(bookId, 'book ID');
  const reviewId = `${bookId}__${user.id}`;
  await firestoreCommit([{ delete: firestoreDocName(`reviews/${reviewId}`) }], idToken!);
}

// --- Personal Reading List ---

export async function listReadingListApi(idToken: string | null): Promise<Book[]> {
  const user = await requireAuthenticatedUser(idToken);
  const docs = await firestoreRunQuery(
    {
      from: [{ collectionId: 'readingList' }],
      orderBy: [{ field: { fieldPath: 'savedAt' }, direction: 'DESCENDING' }],
      limit: 100,
    },
    idToken,
    `users/${user.id}`,
  );
  return docs.map((data) => {
    const genreName = data.genreName ? String(data.genreName) : 'Published work';
    return {
      id: String(data.bookId || data.id),
      title: String(data.title ?? 'Untitled'),
      author: String(data.author ?? 'Unknown author'),
      genreId: genreName,
      genre: { id: genreName, name: genreName },
      ebookUrl: data.ebookUrl ? String(data.ebookUrl) : null,
      coverUrl: data.coverUrl ? String(data.coverUrl) : null,
      source: data.source ? String(data.source) : 'Library catalogue',
      publicDomainCandidate: Boolean(data.publicDomainCandidate),
      digitalAccess: Boolean(data.digitalAccess),
      copies: typeof data.copies === 'number' ? data.copies : 1,
    };
  });
}

export async function saveReadingListItemApi(idToken: string | null, book: Book): Promise<void> {
  const user = await requireAuthenticatedUser(idToken);
  const bookId = assertValidId(book?.id ?? '', 'book ID');
  const docPath = `users/${user.id}/readingList/${bookId}`;
  const existing = await firestoreGetDoc(docPath, idToken);
  if (existing) return;

  const title = (book.title || 'Untitled').trim().slice(0, 255);
  const author = (book.author || 'Unknown author').trim().slice(0, 255);

  await firestoreCommit(
    [
      {
        update: {
          name: firestoreDocName(docPath),
          fields: encodeFirestoreFields({
            bookId,
            title,
            author,
            genreName: (book.genre?.name || 'Published work').slice(0, 128),
            ebookUrl: book.ebookUrl ? book.ebookUrl.slice(0, 500) : null,
            coverUrl: book.coverUrl ? book.coverUrl.slice(0, 500) : null,
            source: (book.source || 'Library catalogue').slice(0, 120),
            publicDomainCandidate: Boolean(book.publicDomainCandidate),
            digitalAccess: Boolean(book.digitalAccess),
            copies: typeof book.copies === 'number' ? Math.max(0, Math.trunc(book.copies)) : 1,
          }),
        },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'savedAt', setToServerValue: 'REQUEST_TIME' }],
      },
    ],
    idToken!,
  );
}

export async function removeReadingListItemApi(
  idToken: string | null,
  bookId: string,
): Promise<void> {
  const user = await requireAuthenticatedUser(idToken);
  assertValidId(bookId, 'book ID');
  await firestoreCommit(
    [{ delete: firestoreDocName(`users/${user.id}/readingList/${bookId}`) }],
    idToken!,
  );
}

export async function clearReadingListApi(idToken: string | null): Promise<void> {
  const user = await requireAuthenticatedUser(idToken);
  const docs = await firestoreRunQuery(
    {
      from: [{ collectionId: 'readingList' }],
      limit: 100,
    },
    idToken,
    `users/${user.id}`,
  );
  if (!docs.length) return;
  const writes: FirestoreWrite[] = docs.map((d) => ({
    delete: firestoreDocName(`users/${user.id}/readingList/${String(d.bookId || d.id)}`),
  }));
  await firestoreCommit(writes, idToken!);
}

export function toErrorResponse(cause: unknown, fallback = 'Request failed.') {
  if (cause instanceof BackendHttpError) {
    return { status: cause.status, message: cause.message };
  }
  return {
    status: 500,
    message: cause instanceof Error ? cause.message : fallback,
  };
}
