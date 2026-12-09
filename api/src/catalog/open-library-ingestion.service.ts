import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { Firestore } from 'firebase-admin/firestore';
import { FirebaseService } from '../firebase/firebase.service';

export type OpenLibraryDoc = {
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
};

type OpenLibrarySearchResponse = {
  numFound?: number;
  docs?: OpenLibraryDoc[];
};

export interface IngestedBookRecord {
  id: string;
  title: string;
  author: string;
  isbn: null;
  publishedYear: number | null;
  copies: number;
  availableCopies: number;
  genreId: string;
  genreName: string;
  description: string | null;
  ebookUrl: string;
  fullTextUrl: string | null;
  coverUrl: string | null;
  rightsStatus: 'PUBLIC_DOMAIN_CANDIDATE';
  publicDomainCandidate: true;
  digitalAccess: true;
  languages: string[];
  editionCount: number;
  source: 'Open Library Ingestion';
}

const OPEN_LIBRARY_SEARCH = 'https://openlibrary.org/search.json';
const PUBLIC_DOMAIN_CUTOFF_YEAR = 1928;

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
  return (preferred || subjects[0] || 'Classic Literature')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 128) || 'Classic Literature';
}

export function mapOpenLibraryDocToInventory(
  doc: OpenLibraryDoc,
  copies = 2,
): IngestedBookRecord | null {
  if (doc.public_scan_b === false) return null;
  if (!doc.key || !doc.title?.trim() || !doc.author_name?.length) return null;
  if (/^laws,\s*etc/i.test(doc.title)) return null;

  const workId = doc.key.replace(/^\/works\//, '');
  if (!/^[a-zA-Z0-9_-]{1,120}$/.test(workId)) return null;

  const id = `ol-${workId}`;
  const subjects = (doc.subject ?? [])
    .filter((s) => !/^(accessible book|protected daisy|in library|internet archive)/i.test(s))
    .slice(0, 8);
  const genreName = pickPrimaryGenre(subjects);
  const iaId = doc.ia?.find((val) => !val.startsWith('isbn_') && !val.startsWith('bwb_')) ?? doc.ia?.[0];
  const fullTextUrl = iaId ? `https://archive.org/details/${encodeURIComponent(iaId)}` : null;
  const safeCopies = Math.max(1, Math.min(100, Math.trunc(copies)));
  const langs = (doc.language?.length ? doc.language : ['eng'])
    .map((l) => String(l).trim().slice(0, 32))
    .filter(Boolean)
    .slice(0, 20);

  return {
    id,
    title: doc.title.trim().slice(0, 255),
    author: doc.author_name.slice(0, 3).join(', ').trim().slice(0, 255),
    isbn: null,
    publishedYear:
      typeof doc.first_publish_year === 'number' &&
      doc.first_publish_year >= 0 &&
      doc.first_publish_year <= PUBLIC_DOMAIN_CUTOFF_YEAR
        ? Math.trunc(doc.first_publish_year)
        : null,
    copies: safeCopies,
    availableCopies: safeCopies,
    genreId: genreName,
    genreName,
    description: subjects.length
      ? subjects.slice(0, 5).join(' · ').slice(0, 2000)
      : 'Public-domain published work ingested live from Open Library.',
    ebookUrl: `https://openlibrary.org${doc.key}`.slice(0, 500),
    fullTextUrl: fullTextUrl ? fullTextUrl.slice(0, 500) : null,
    coverUrl: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`.slice(0, 500)
      : null,
    rightsStatus: 'PUBLIC_DOMAIN_CANDIDATE',
    publicDomainCandidate: true,
    digitalAccess: true,
    languages: langs.length ? langs : ['eng'],
    editionCount: doc.edition_count ?? 1,
    source: 'Open Library Ingestion',
  };
}

export async function fetchOpenLibraryPublicDomainBatch(options?: {
  targetCount?: number;
  search?: string;
  copies?: number;
  fetchImpl?: typeof fetch;
}): Promise<IngestedBookRecord[]> {
  const targetCount = Math.max(50, Math.min(200, Math.trunc(options?.targetCount ?? 60)));
  const copies = Math.max(1, Math.min(100, Math.trunc(options?.copies ?? 2)));
  const search = options?.search?.trim() ?? '';
  const fetchFn = options?.fetchImpl ?? fetch;

  const collected: IngestedBookRecord[] = [];
  const seenIds = new Set<string>();

  for (let page = 1; page <= 5 && collected.length < targetCount; page++) {
    const queryParts: string[] = [];
    if (search) {
      const safeSearch = search.replace(/[()[\]{}:"\\]/g, ' ').replace(/\s+/g, ' ').trim();
      if (safeSearch) queryParts.push(`(${safeSearch})`);
    }
    queryParts.push(`first_publish_year:[1600 TO ${PUBLIC_DOMAIN_CUTOFF_YEAR}]`, 'language:eng');

    const url = new URL(OPEN_LIBRARY_SEARCH);
    url.searchParams.set('q', queryParts.join(' AND '));
    url.searchParams.set('has_fulltext', 'true');
    url.searchParams.set(
      'fields',
      'key,title,author_name,first_publish_year,subject,language,cover_i,edition_count,public_scan_b,ia',
    );
    url.searchParams.set('sort', 'editions');
    url.searchParams.set('page', String(page));
    url.searchParams.set('limit', '85');

    const response = await fetchFn(url.toString(), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'MidnightLibraryIngestion/1.0 (+https://github.com/yourtechbaddie-ke/library-management-system)',
      },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      throw new Error(`Open Library returned HTTP ${response.status}.`);
    }

    const payload = (await response.json()) as OpenLibrarySearchResponse;
    const docs = payload.docs ?? [];
    if (docs.length === 0) break;

    for (const doc of docs) {
      const mapped = mapOpenLibraryDocToInventory(doc, copies);
      if (!mapped || seenIds.has(mapped.id)) continue;
      seenIds.add(mapped.id);
      collected.push(mapped);
      if (collected.length >= targetCount) break;
    }

    const numFound = Number(payload.numFound ?? 0);
    if (numFound > 0 && page * 85 >= numFound) break;
  }

  return collected;
}

export async function runOpenLibraryFirestoreIngestion(
  db: Firestore,
  options?: {
    targetCount?: number;
    search?: string;
    copies?: number;
    createdBy?: string;
    fetchImpl?: typeof fetch;
  },
): Promise<{
  fetched: number;
  created: number;
  skipped: number;
  source: string;
  sampleIds: string[];
}> {
  const books = await fetchOpenLibraryPublicDomainBatch(options);
  if (books.length === 0) {
    throw new Error('Open Library returned zero eligible copyright-free works.');
  }

  const collectionRef = db.collection('books');
  const existingSnapshot = await collectionRef.select().get();
  const existingIds = new Set(existingSnapshot.docs.map((d) => d.id));
  const toInsert = books.filter((b) => !existingIds.has(b.id));
  const createdBy = options?.createdBy?.trim() || 'system-ingestion';
  const now = new Date().toISOString();

  for (let i = 0; i < toInsert.length; i += 400) {
    const batch = db.batch();
    const slice = toInsert.slice(i, i + 400);
    for (const item of slice) {
      const { id, fullTextUrl: _fullTextUrl, editionCount: _editionCount, ...persisted } = item;
      batch.set(collectionRef.doc(id), {
        ...persisted,
        createdBy,
        createdAt: now,
        updatedAt: now,
      });
    }
    await batch.commit();
  }

  return {
    fetched: books.length,
    created: toInsert.length,
    skipped: books.length - toInsert.length,
    source: OPEN_LIBRARY_SEARCH,
    sampleIds: toInsert.slice(0, 5).map((b) => b.id),
  };
}

@Injectable()
export class OpenLibraryIngestionService {
  constructor(private readonly firebase: FirebaseService) {}

  async ingest(options?: {
    targetCount?: number;
    search?: string;
    copies?: number;
    createdBy?: string;
  }) {
    try {
      return await runOpenLibraryFirestoreIngestion(this.firebase.db, options);
    } catch (error) {
      throw new ServiceUnavailableException(
        error instanceof Error
          ? error.message
          : 'Live Open Library ingestion failed.',
      );
    }
  }
}
