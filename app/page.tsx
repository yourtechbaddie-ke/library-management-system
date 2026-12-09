import { getLiveGenres, searchLivePublicDomainBooks } from './lib/live-catalog';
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

  try {
    const [bookResult, genreResult] = await Promise.all([
      searchLivePublicDomainBooks({ page: 1, limit: 60 }),
      getLiveGenres(),
    ]);
    books = Array.isArray(bookResult.data) ? bookResult.data : [];
    initialMeta = bookResult.meta;
    genres = Array.isArray(genreResult) ? genreResult : [];
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'The live catalogue service could not be reached.';
  }

  return <CatalogExplorer books={books} genres={genres} initialMeta={initialMeta} error={error || undefined} />;
}