import firebaseConfig from '../../firebase-applet-config.json';
import type { Book, Genre } from './types';

type OpenLibrarySearchDoc = {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  subject?: string[];
  language?: string[];
  cover_i?: number;
  edition_count?: number;
  public_scan_b?: boolean;
  ia?: string[];
  id_project_gutenberg?: string[];
};

type OpenLibrarySearchResponse = {
  numFound?: number;
  docs?: OpenLibrarySearchDoc[];
};

type OpenLibraryWorkResponse = {
  key?: string;
  title?: string;
  description?: string | { value?: string };
  first_publish_date?: string;
  subjects?: string[];
  covers?: number[];
  authors?: Array<{ author?: { key?: string } }>;
};

type FirestoreRestValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  nullValue?: null;
  arrayValue?: { values?: FirestoreRestValue[] };
};

type FirestoreRestDocument = {
  name?: string;
  fields?: Record<string, FirestoreRestValue>;
};

const OPEN_LIBRARY_SEARCH = 'https://openlibrary.org/search.json';
const OPEN_LIBRARY_WORK = 'https://openlibrary.org';
const GUTENDEX_API = 'https://gutendex.com/books/';
const PUBLIC_DOMAIN_CUTOFF_YEAR = 1928;

const liveCache = new Map<string, { expiresAt: number; value: unknown }>();

function readCached<T>(key: string): T | null {
  const hit = liveCache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value as T;
  return null;
}

function writeCached(key: string, value: unknown, ttlMs = 10 * 60 * 1000) {
  liveCache.set(key, { expiresAt: Date.now() + ttlMs, value });
}

function firestoreBaseUrl(): string | null {
  const { projectId, firestoreDatabaseId } = firebaseConfig;
  if (!projectId || projectId === 'remixed-project-id') return null;
  const dbId = firestoreDatabaseId || '(default)';
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents`;
}

function decodeFirestoreValue(val?: FirestoreRestValue): unknown {
  if (!val) return null;
  if ('stringValue' in val) return val.stringValue ?? '';
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return val.timestampValue ?? '';
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values ?? []).map((item) => decodeFirestoreValue(item));
  }
  return null;
}

function docToObject(doc: FirestoreRestDocument): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const id = doc.name?.split('/').pop() ?? '';
  out.id = id;
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

export async function fetchFirestoreInventoryBooks(): Promise<Book[]> {
  const base = firestoreBaseUrl();
  if (!base) return [];
  try {
    const res = await fetch(
      `${base}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'books' }],
            limit: 250,
          },
        }),
        signal: AbortSignal.timeout(6000),
        cache: 'no-store',
      },
    );
    if (!res.ok) return [];
    const payload = (await res.json()) as Array<{ document?: FirestoreRestDocument }>;
    return payload
      .map((entry) => entry.document)
      .filter((doc): doc is FirestoreRestDocument => Boolean(doc?.fields))
      .map((doc) => {
        const raw = docToObject(doc);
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
          languages: Array.isArray(raw.languages) ? raw.languages.map(String) : ['en'],
          source: String(raw.source ?? 'Library Inventory'),
        } satisfies Book;
      });
  } catch {
    return [];
  }
}

export async function fetchFirestoreSingleBook(id: string): Promise<Book | null> {
  const base = firestoreBaseUrl();
  if (!base) return null;
  try {
    const res = await fetch(
      `${base}/books/${encodeURIComponent(id)}?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      },
    );
    if (!res.ok) return null;
    const doc = (await res.json()) as FirestoreRestDocument;
    if (!doc.fields) return null;
    const raw = docToObject(doc);
    const genreName =
      typeof raw.genreName === 'string' && raw.genreName ? raw.genreName : 'Library Collection';
    return {
      id: String(raw.id || id),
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
      languages: Array.isArray(raw.languages) ? raw.languages.map(String) : ['en'],
      source: String(raw.source ?? 'Library Inventory'),
    };
  } catch {
    return null;
  }
}

export async function fetchFirestoreGenres(): Promise<Genre[]> {
  const base = firestoreBaseUrl();
  if (!base) return [];
  try {
    const res = await fetch(
      `${base}:runQuery?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'genres' }],
            limit: 100,
          },
        }),
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      },
    );
    if (!res.ok) return [];
    const payload = (await res.json()) as Array<{ document?: FirestoreRestDocument }>;
    return payload
      .map((entry) => entry.document)
      .filter((doc): doc is FirestoreRestDocument => Boolean(doc?.fields))
      .map((doc) => {
        const raw = docToObject(doc);
        return {
          id: String(raw.id),
          name: String(raw.name ?? raw.id),
          description: raw.description ? String(raw.description) : null,
          source: String(raw.source ?? 'Library'),
        };
      });
  } catch {
    return [];
  }
}

function cleanSubject(raw?: string): string {
  if (!raw) return 'Classic Literature';
  return raw.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48) || 'Classic Literature';
}

function pickPrimaryGenre(subjects: string[] = []): string {
  const preferred = subjects.find((s) => {
    const lower = s.toLowerCase();
    return (
      !lower.includes('accessible book') &&
      !lower.includes('protected daisy') &&
      !lower.includes('in library') &&
      !lower.includes('lending library') &&
      !lower.includes('open library staff') &&
      !lower.includes('nytimes') &&
      !lower.includes('nyt:') &&
      s.length <= 42
    );
  });
  return cleanSubject(preferred || subjects[0]);
}

function mapOpenLibraryDoc(doc: OpenLibrarySearchDoc): Book | null {
  if (!doc.key || !doc.title || !doc.author_name?.length) return null;
  if (/^laws,\s*etc/i.test(doc.title)) return null;
  const workId = doc.key.replace(/^\/works\//, '');
  if (!/^[A-Za-z0-9_-]+$/.test(workId)) return null;

  const subjects = (doc.subject ?? []).filter((s) => !/^(accessible book|protected daisy|in library|internet archive)/i.test(s)).slice(0, 8);
  const genreName = pickPrimaryGenre(subjects);
  const iaId = doc.ia?.find((id) => !id.startsWith('isbn_') && !id.startsWith('bwb_')) ?? doc.ia?.[0];
  const fullTextUrl = iaId ? `https://archive.org/details/${encodeURIComponent(iaId)}` : null;

  return {
    id: `ol-${workId}`,
    title: doc.title.trim(),
    author: doc.author_name.slice(0, 3).join(', '),
    publishedYear: typeof doc.first_publish_year === 'number' ? doc.first_publish_year : null,
    copies: 1,
    availableCopies: 1,
    genreId: genreName,
    genre: { id: genreName, name: genreName, source: 'Open Library' },
    description: subjects.length ? subjects.slice(0, 5).join(' · ') : 'Public-domain published work available for open reading.',
    ebookUrl: `https://openlibrary.org${doc.key}`,
    fullTextUrl,
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
    rightsStatus: 'PUBLIC_DOMAIN_CANDIDATE',
    publicDomainCandidate: true,
    digitalAccess: true,
    subjects,
    languages: (doc.language ?? ['eng']).slice(0, 4),
    editionCount: doc.edition_count ?? 1,
    gutenbergId:
      [...(doc.id_project_gutenberg ?? [])]
        .filter((id) => /^\d+$/.test(id))
        .sort((a, b) => Number(a) - Number(b))[0] ?? null,
    source: 'Open Library Public Domain',
  };
}

export async function searchLivePublicDomainBooks(params: {
  search?: string;
  genreId?: string;
  page?: number;
  limit?: number;
}): Promise<{
  data: Book[];
  meta: { total: number; page: number; limit: number; totalPages: number; hasMore: boolean; source: string; inventoryCount: number };
}> {
  const page = Math.max(1, params.page ?? 1);
  const requestedLimit = Math.max(1, Math.min(100, params.limit ?? 60));
  const search = params.search?.trim() ?? '';
  const genreFilter = params.genreId && params.genreId !== 'all' ? params.genreId.trim() : '';

  const inventoryPromise = page === 1 ? fetchFirestoreInventoryBooks() : Promise.resolve([]);

  // Build Open Library query strictly scoped to verified pre-1928 public-scan works
  // Put free-text search first inside parens so Open Library's Solr parser matches titles/authors reliably.
  const queryParts: string[] = [];
  if (search) {
    const safeSearch = search.replace(/[()[\]{}:"\\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (safeSearch) queryParts.push(`(${safeSearch})`);
  }
  if (genreFilter && !genreFilter.startsWith('g-') && genreFilter.length < 60) {
    queryParts.push(`subject:"${genreFilter.replace(/"/g, '')}"`);
  }
  queryParts.push(`first_publish_year:[1600 TO ${PUBLIC_DOMAIN_CUTOFF_YEAR}]`, 'language:eng');

  const url = new URL(OPEN_LIBRARY_SEARCH);
  url.searchParams.set('q', queryParts.join(' AND '));
  url.searchParams.set('has_fulltext', 'true');
  url.searchParams.set('fields', 'key,title,author_name,first_publish_year,subject,language,cover_i,edition_count,public_scan_b,ia,id_project_gutenberg');
  url.searchParams.set('sort', 'editions');
  url.searchParams.set('page', String(page));
  // Request a slightly larger slice so after conservative filtering we always return >= 50 live books on default view
  const fetchLimit = Math.min(100, Math.max(requestedLimit + 15, 72));
  url.searchParams.set('limit', String(fetchLimit));

  const cacheKey = url.toString();
  let livePayload = readCached<OpenLibrarySearchResponse>(cacheKey);

  if (!livePayload) {
    const response = await fetch(url.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MidnightLibraryCapstone/1.0 (contact: library@midnightlibrary.app)',
      },
      signal: AbortSignal.timeout(12000),
      cache: 'no-store',
    });
    if (!response.ok) {
      throw new Error(`Live catalogue service returned HTTP ${response.status}.`);
    }
    livePayload = (await response.json()) as OpenLibrarySearchResponse;
    writeCached(cacheKey, livePayload);
  }

  const mappedLive = (livePayload.docs ?? [])
    .filter((doc) => doc.public_scan_b !== false)
    .map(mapOpenLibraryDoc)
    .filter((book): book is Book => Boolean(book));

  const inventoryBooks = await inventoryPromise;
  const filteredInventory = inventoryBooks.filter((book) => {
    const matchesSearch =
      !search ||
      [book.title, book.author, book.isbn ?? '', book.genre?.name ?? '']
        .join(' ')
        .toLowerCase()
        .includes(search.toLowerCase());
    const matchesGenre =
      !genreFilter ||
      book.genreId === genreFilter ||
      book.genre?.name?.toLowerCase() === genreFilter.toLowerCase();
    return matchesSearch && matchesGenre;
  });

  const seenIds = new Set(filteredInventory.map((b) => b.id));
  const combined = [...filteredInventory, ...mappedLive.filter((b) => !seenIds.has(b.id))];
  const finalBooks = combined.slice(0, Math.max(requestedLimit, page === 1 && !search && !genreFilter ? 60 : requestedLimit));
  const upstreamTotal = Number(livePayload.numFound ?? mappedLive.length);
  const total = upstreamTotal + filteredInventory.length;

  return {
    data: finalBooks,
    meta: {
      total,
      page,
      limit: requestedLimit,
      totalPages: Math.max(1, Math.ceil(total / requestedLimit)),
      hasMore: upstreamTotal > page * fetchLimit,
      source: 'Open Library Public Domain + Library Inventory',
      inventoryCount: inventoryBooks.length,
    },
  };
}

export async function getLiveBookById(id: string): Promise<Book | null> {
  const cached = readCached<Book>(`book:${id}`);
  if (cached) return cached;

  if (id.startsWith('ol-')) {
    const workId = id.slice(3);
    if (!/^[A-Za-z0-9_-]+$/.test(workId)) return null;
    const res = await fetch(`${OPEN_LIBRARY_WORK}/works/${encodeURIComponent(workId)}.json`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const work = (await res.json()) as OpenLibraryWorkResponse;

    // Resolve author names in parallel (max 3)
    const authorKeys = (work.authors ?? [])
      .map((a) => a.author?.key)
      .filter((k): k is string => Boolean(k))
      .slice(0, 3);
    const authorNames = await Promise.all(
      authorKeys.map(async (key) => {
        try {
          const aRes = await fetch(`${OPEN_LIBRARY_WORK}${key}.json`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(5000),
          });
          if (!aRes.ok) return null;
          const aData = (await aRes.json()) as { name?: string };
          return aData.name ?? null;
        } catch {
          return null;
        }
      }),
    );

    const description =
      typeof work.description === 'string'
        ? work.description
        : work.description?.value ?? null;
    const subjects = (work.subjects ?? []).slice(0, 10);
    const genreName = pickPrimaryGenre(subjects);
    const coverId = work.covers?.find((c) => c > 0);
    const yearMatch = /\b(1\d{3}|20[0-2]\d)\b/.exec(work.first_publish_date ?? '');

    const book: Book = {
      id,
      title: work.title ?? 'Published Work',
      author: authorNames.filter(Boolean).join(', ') || 'Public-domain author',
      publishedYear: yearMatch ? Number(yearMatch[1]) : null,
      copies: 1,
      availableCopies: 1,
      genreId: genreName,
      genre: { id: genreName, name: genreName, source: 'Open Library' },
      description: description || (subjects.length ? subjects.slice(0, 6).join(' · ') : 'Published public-domain work from Open Library.'),
      ebookUrl: `https://openlibrary.org/works/${workId}`,
      coverUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : null,
      rightsStatus: 'PUBLIC_DOMAIN_CANDIDATE',
      publicDomainCandidate: true,
      digitalAccess: true,
      subjects,
      languages: ['eng'],
      source: 'Open Library Public Domain',
    };
    writeCached(`book:${id}`, book);
    return book;
  }

  if (id.startsWith('gutenberg-')) {
    const numId = id.slice('gutenberg-'.length);
    if (!/^\d+$/.test(numId)) return null;
    try {
      const res = await fetch(`${GUTENDEX_API}${numId}/`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
        cache: 'no-store',
      });
      if (res.ok) {
        const g = (await res.json()) as {
          id: number;
          title: string;
          authors?: Array<{ name: string }>;
          subjects?: string[];
          languages?: string[];
          copyright?: boolean;
        };
        const genreName = pickPrimaryGenre(g.subjects ?? []);
        const book: Book = {
          id,
          title: g.title,
          author: (g.authors ?? []).map((a) => a.name).join(', ') || 'Unknown author',
          copies: 1,
          availableCopies: 1,
          genreId: genreName,
          genre: { id: genreName, name: genreName, source: 'Project Gutenberg' },
          description: (g.subjects ?? []).slice(0, 5).join(' · '),
          ebookUrl: `https://www.gutenberg.org/ebooks/${g.id}`,
          rightsStatus: g.copyright === false ? 'PUBLIC_DOMAIN_CANDIDATE' : 'RIGHTS_REQUIRE_REVIEW',
          publicDomainCandidate: g.copyright === false,
          digitalAccess: true,
          subjects: g.subjects ?? [],
          languages: g.languages ?? ['en'],
          gutenbergId: numId,
          source: 'Project Gutenberg',
        };
        writeCached(`book:${id}`, book);
        return book;
      }
    } catch {
      // Fall through to Firestore check
    }
  }

  return fetchFirestoreSingleBook(id);
}

export async function getLiveGenres(): Promise<Genre[]> {
  const [liveResult, customGenres] = await Promise.all([
    searchLivePublicDomainBooks({ page: 1, limit: 60 }).catch(() => ({ data: [] as Book[], meta: null })),
    fetchFirestoreGenres(),
  ]);

  const map = new Map<string, Genre>();
  for (const book of liveResult.data) {
    if (book.genre?.name && !map.has(book.genre.name)) {
      map.set(book.genre.name, { id: book.genre.name, name: book.genre.name, source: 'Open Library' });
    }
  }
  for (const g of customGenres) {
    map.set(g.id, g);
  }
  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 40);
}
