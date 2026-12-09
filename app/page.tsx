import { apiServerRequest } from './lib/server-api';
import type { Book, Genre } from './lib/types';
import { CatalogExplorer } from './components/CatalogExplorer';

export const dynamic = 'force-dynamic';

type BookList = { data: Book[]; meta?: { total: number; page: number; limit: number; totalPages: number; hasMore?: boolean } };

export default async function HomePage() {
  let books: Book[] = [];
  let genres: Genre[] = [];
  let initialMeta: BookList['meta'];
  let error = '';

  try {
    const [bookResult, genreResult] = await Promise.all([
      apiServerRequest<BookList>('/api/books?limit=100'),
      apiServerRequest<Genre[]>('/api/genres'),
    ]);
    books = Array.isArray(bookResult.data) ? bookResult.data : [];
    initialMeta = bookResult.meta;
    genres = Array.isArray(genreResult) ? genreResult : [];
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'The library API could not be reached.';
  }

  return <CatalogExplorer books={books} genres={genres} initialMeta={initialMeta} error={error || undefined} />;
}