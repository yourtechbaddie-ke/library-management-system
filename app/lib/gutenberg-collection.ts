import type { Book } from './types';

type GutenbergAuthor = {
  name: string;
  birth_year?: number | null;
  death_year?: number | null;
};

type GutenbergRecord = {
  id: number;
  title: string;
  authors?: GutenbergAuthor[];
  translators?: GutenbergAuthor[];
  editors?: GutenbergAuthor[];
  subjects?: string[];
  bookshelves?: string[];
  languages?: string[];
  copyright?: boolean | null;
  download_count?: number;
  formats?: Record<string, string>;
};

type GutenbergPage = {
  count: number;
  next: string | null;
  results: GutenbergRecord[];
};

const API = 'https://gutendex.com/books/';
const TARGET_COUNT = 50;
const MAX_AUTHOR_DEATH_YEAR = 1975;
let cached: { expiresAt: number; books: Book[] } | null = null;

function isScreened(record: GutenbergRecord): boolean {
  const authors = record.authors ?? [];
  const creditedContributors = [
    ...authors,
    ...(record.translators ?? []),
    ...(record.editors ?? []),
  ];
  const formats = record.formats ?? {};
  const hasReadableText = Object.entries(formats).some(([mime, url]) =>
    (/^text\/(html|plain)/i.test(mime) && /^https:\/\/(www\.)?gutenberg\.org\//i.test(url)),
  );

  return (
    record.copyright === false &&
    (record.languages ?? []).includes('en') &&
    authors.length > 0 &&
    creditedContributors.every(
      (contributor) =>
        typeof contributor.death_year === 'number' &&
        contributor.death_year <= MAX_AUTHOR_DEATH_YEAR,
    ) &&
    hasReadableText
  );
}

function mapRecord(record: GutenbergRecord): Book {
  const formats = record.formats ?? {};
  const textEntry =
    Object.entries(formats).find(([mime]) => /^text\/html/i.test(mime)) ??
    Object.entries(formats).find(([mime]) => /^text\/plain/i.test(mime));
  const coverUrl = formats['image/jpeg'];
  const subjects = (record.subjects ?? []).slice(0, 8);
  const genreName =
    subjects.find((subject) => subject.length <= 48 && !/\b(large print|accessible|gutenberg)\b/i.test(subject)) ??
    record.bookshelves?.[0] ??
    'Classic Literature';

  return {
    id: `gutenberg-${record.id}`,
    title: record.title,
    author: (record.authors ?? []).map((author) => author.name).join(', '),
    copies: 1,
    availableCopies: 1,
    genreId: genreName,
    genre: { id: genreName, name: genreName, source: 'Project Gutenberg' },
    description: subjects.slice(0, 5).join(' · ') || 'A screened classic from the Project Gutenberg collection.',
    fullTextUrl: textEntry?.[1] ?? null,
    ebookUrl: `https://www.gutenberg.org/ebooks/${record.id}`,
    coverUrl: coverUrl ?? null,
    rightsStatus: 'PUBLIC_DOMAIN_CANDIDATE',
    publicDomainCandidate: true,
    digitalAccess: true,
    subjects,
    languages: ['en'],
    downloadCount: record.download_count ?? 0,
    gutenbergId: String(record.id),
    source: 'Project Gutenberg · screened 50-book shelf',
  };
}

/**
 * A fixed-size, popularity-ordered Project Gutenberg shelf. Every returned work
 * must be marked copyright=false by Gutendex, be English, provide readable text,
 * and have complete death-year metadata for every listed author, translator,
 * and editor no later than 1975. This is a conservative Kenya-oriented screen,
 * not a substitute for checking the specific work's legal status.
 */
export async function getScreenedGutenbergCollection(): Promise<Book[]> {
  if (cached && cached.expiresAt > Date.now()) return cached.books;

  const records: GutenbergRecord[] = [];
  for (let page = 1; page <= 5 && records.length < TARGET_COUNT; page += 1) {
    const url = new URL(API);
    url.searchParams.set('copyright', 'false');
    url.searchParams.set('languages', 'en');
    url.searchParams.set('author_year_end', String(MAX_AUTHOR_DEATH_YEAR));
    url.searchParams.set('sort', 'popular');
    url.searchParams.set('page', String(page));

    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(12000),
      next: { revalidate: 86400 },
    });
    if (!response.ok) {
      throw new Error(`Project Gutenberg catalogue returned HTTP ${response.status}.`);
    }

    const payload = (await response.json()) as GutenbergPage;
    records.push(...(payload.results ?? []).filter(isScreened));
    if (!payload.next) break;
  }

  const unique = new Map<number, GutenbergRecord>();
  for (const record of records) {
    if (!unique.has(record.id)) unique.set(record.id, record);
  }

  const books = Array.from(unique.values())
    .slice(0, TARGET_COUNT)
    .map(mapRecord);

  if (books.length !== TARGET_COUNT) {
    throw new Error(
      `Only ${books.length} books passed the current rights and full-text checks; the 50-book shelf was not published.`,
    );
  }

  cached = { expiresAt: Date.now() + 24 * 60 * 60 * 1000, books };
  return books;
}
