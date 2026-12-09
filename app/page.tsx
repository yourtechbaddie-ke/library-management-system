import { getLiveGenres, searchLivePublicDomainBooks } from './lib/live-catalog';
import { getScreenedGutenbergCollection } from './lib/gutenberg-collection';
import type { Book, Genre } from './lib/types';
import { CatalogExplorer } from './components/CatalogExplorer';

export const dynamic = 'force-dynamic';

type BookListMeta = {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasMore?: boolean;
  source?: string;
  inventoryCount?: number;
};

export default async function HomePage() {
  let books: Book[] = [];
  let genres: Genre[] = [];
  let initialMeta: BookListMeta | undefined;
  let error = '';
  let gutenbergError = '';

  try {
    const [bookResult, genreResult] = await Promise.all([
      searchLivePublicDomainBooks({ page: 1, limit: 60 }),
      getLiveGenres(),
    ]);
    let gutenbergBooks: Book[] = [];
    try {
      gutenbergBooks = await getScreenedGutenbergCollection();
    } catch (cause) {
      gutenbergError = cause instanceof Error ? cause.message : 'The featured Project Gutenberg shelf is temporarily unavailable.';
    }

    const seen = new Set<string>();
    books = [...gutenbergBooks, ...(bookResult.data ?? [])].filter((book) => {
      if (seen.has(book.id)) return false;
      seen.add(book.id);
      return true;
    });
    initialMeta = {
      ...bookResult.meta,
      total: Math.max(bookResult.meta.total, books.length),
      source: 'Screened Project Gutenberg shelf + Open Library + Library Inventory',
    };
    genres = Array.isArray(genreResult) ? genreResult : [];
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'The live catalogue service could not be reached.';
  }

  return (
    <CatalogExplorer
      books={books}
      genres={genres}
      initialMeta={initialMeta}
      error={error || undefined}
      gutenbergError={gutenbergError || undefined}
    />
  );
}
