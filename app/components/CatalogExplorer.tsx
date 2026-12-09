'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import { listInventoryBooks } from '../lib/firestore-data';
import type { Book, Genre } from '../lib/types';
import { BookCard } from './BookCard';
import { useAuth } from './AuthProvider';

type BookList = {
  data: Book[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore?: boolean;
    source?: string;
    inventoryCount?: number;
  };
};

type SortMode = 'editions' | 'year-asc' | 'title-asc' | 'inventory';

export function CatalogExplorer({
  books,
  genres,
  initialMeta,
  error: initialError,
  gutenbergError,
}: {
  books: Book[];
  genres: Genre[];
  initialMeta?: BookList['meta'];
  error?: string;
  gutenbergError?: string;
}) {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [genreId, setGenreId] = useState('all');
  const [sortBy, setSortBy] = useState<SortMode>('editions');
  const [results, setResults] = useState<Book[]>(books);
  const [liveInventory, setLiveInventory] = useState<Book[]>([]);
  const [page, setPage] = useState(initialMeta?.page || 1);
  const [hasMore, setHasMore] = useState(initialMeta?.hasMore ?? false);
  const [total, setTotal] = useState(initialMeta?.total || books.length);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError || '');

  // Keep library inventory synchronized live in the client
  useEffect(() => {
    let active = true;
    void listInventoryBooks()
      .then((inv) => {
        if (active) setLiveInventory(inv);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!query.trim() && genreId === 'all') {
      setLoading(false);
      setResults(books);
      setPage(initialMeta?.page || 1);
      setHasMore(initialMeta?.hasMore ?? false);
      setTotal(initialMeta?.total || books.length);
      setError(initialError || '');
      return () => {
        active = false;
      };
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ page: '1', limit: '60' });
        if (query.trim()) params.set('search', query.trim());
        if (genreId !== 'all') params.set('genreId', genreId);
        const response = await apiFetch<BookList>('/books?' + params.toString());
        if (!active) return;
        setResults(response.data || []);
        setPage(response.meta?.page || 1);
        setHasMore(response.meta?.hasMore ?? false);
        setTotal(response.meta?.total || response.data.length);
        setError('');
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'Live catalogue search failed.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 320);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, genreId, books, initialMeta, initialError]);

  async function loadMore() {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: '60' });
      if (query.trim()) params.set('search', query.trim());
      if (genreId !== 'all') params.set('genreId', genreId);
      const response = await apiFetch<BookList>('/books?' + params.toString());
      setResults((current) => {
        const ids = new Set(current.map((book) => book.id));
        return [...current, ...(response.data || []).filter((book) => !ids.has(book.id))];
      });
      setPage(response.meta?.page || page + 1);
      setHasMore(response.meta?.hasMore ?? false);
      setTotal(response.meta?.total || total);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load more titles.');
    } finally {
      setLoading(false);
    }
  }

  const displayedBooks = useMemo(() => {
    const filteredInv = liveInventory.filter((inv) => {
      const matchesSearch =
        !query.trim() ||
        [inv.title, inv.author, inv.isbn ?? '', inv.genre?.name ?? '']
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase());
      const matchesGenre =
        genreId === 'all' ||
        inv.genreId === genreId ||
        inv.genre?.name?.toLowerCase() === genreId.toLowerCase();
      return matchesSearch && matchesGenre;
    });

    const seen = new Set(filteredInv.map((b) => b.id));
    const merged = [...filteredInv, ...results.filter((b) => !seen.has(b.id))];

    if (sortBy === 'year-asc') {
      return [...merged].sort((a, b) => (a.publishedYear ?? 9999) - (b.publishedYear ?? 9999));
    }
    if (sortBy === 'title-asc') {
      return [...merged].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (sortBy === 'inventory') {
      return [...merged].sort((a, b) => {
        const aInv = a.source?.includes('Inventory') || a.source === 'LIBRARIAN_CATALOGUE' ? 0 : 1;
        const bInv = b.source?.includes('Inventory') || b.source === 'LIBRARIAN_CATALOGUE' ? 0 : 1;
        return aInv - bInv;
      });
    }
    return merged;
  }, [liveInventory, results, query, genreId, sortBy]);

  const inventoryCount = useMemo(
    () =>
      displayedBooks.filter(
        (b) => b.source?.includes('Inventory') || b.source === 'LIBRARIAN_CATALOGUE',
      ).length,
    [displayedBooks],
  );
  const availableCopies = useMemo(
    () => displayedBooks.reduce((sum, book) => sum + Math.max(0, Number(book.availableCopies ?? book.copies ?? 1)), 0),
    [displayedBooks],
  );

  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">WELCOME TO YOUR READING ROOM</span>
          <h1>
            Every book holds
            <br />a world.
          </h1>
          <p>
            Explore a 50-title Project Gutenberg shelf screened for English full text, a clear
            non-copyrighted catalogue flag, and author death-year records, alongside the wider
            archive and librarian-curated holdings.
          </p>
        </div>
        <aside className="hero-note">
          “A library is not a luxury but one of the necessities of life.”
          <br />
          <span className="eyebrow">— HENRY WARD BEECHER</span>
        </aside>
      </section>

      <section className="stats-row" aria-label="Library statistics">
        <article className="stat-card">
          <small>BOOKS ON THE SHELVES</small>
          <strong>{displayedBooks.length.toLocaleString()}</strong>
          <span>Live public-domain candidates and curated holdings</span>
        </article>
        <article className="stat-card">
          <small>AVAILABLE COPIES</small>
          <strong>{availableCopies.toLocaleString()}</strong>
          <span>Including {inventoryCount.toLocaleString()} library-held titles</span>
        </article>
        <article className="stat-card">
          <small>GENRE COLLECTIONS</small>
          <strong>{genres.length.toLocaleString()}</strong>
          <span>Different subjects to explore</span>
        </article>
      </section>

      <section className="ai-studio-feature" aria-label="Featured reading room message">
        <div className="ai-studio-feature-copy">
          <span className="eyebrow">FROM THE LIBRARIAN'S DESK · A THOUGHT FOR TODAY</span>
          <h2>Lose yourself between the pages.</h2>
          <p>Start with 50 carefully screened Project Gutenberg classics, then wander through the wider open-library catalogue. Each featured title links to its source edition and available full text.</p>
          <div className="ai-studio-feature-actions">
            <a className="ai-studio-feature-link" href="#catalogue">Explore the collection ↗</a>
            {user?.role === 'LIBRARIAN' ? <Link className="button button-gold button-sm" href="/admin">Add a title</Link> : null}
          </div>
        </div>
        <div className="ai-studio-feature-art" aria-hidden="true">
          <span className="ai-studio-orb" />
          <span className="ai-studio-book ai-studio-book-one" />
          <span className="ai-studio-book ai-studio-book-two" />
          <span className="ai-studio-book ai-studio-book-three" />
        </div>
      </section>

      {gutenbergError ? (
        <p className="error-state" role="status">
          The featured 50-book Project Gutenberg shelf could not be refreshed: {gutenbergError}
          The wider catalogue remains available below.
        </p>
      ) : null}

      <section id="catalogue">
        <div className="catalogue-toolbar">
          <div>
            <span className="eyebrow">THE LIVE CATALOGUE</span>
            <h2 className="section-title">Published works</h2>
            <p className="section-subtitle">
              Showing {displayedBooks.length} of {total.toLocaleString()} live copyright-free works
              {loading ? ' · updating…' : ''}
            </p>
          </div>
          <div className="filter-controls">
            <input
              className="field search-field"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search titles, authors, or subjects…"
              aria-label="Search the live catalogue"
            />
            <select
              className="filter-select"
              value={genreId}
              onChange={(event) => setGenreId(event.target.value)}
              aria-label="Filter by subject"
            >
              <option value="all">All subjects</option>
              {genres.map((genre) => (
                <option key={genre.id} value={genre.id}>
                  {genre.name}
                </option>
              ))}
            </select>
            <select
              className="filter-select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortMode)}
              aria-label="Sort catalogue"
            >
              <option value="editions">Most editions</option>
              <option value="year-asc">Earliest year</option>
              <option value="title-asc">Title A–Z</option>
              <option value="inventory">Inventory first</option>
            </select>
            <button
              type="button"
              className="button button-quiet button-sm"
              onClick={() => { setQuery(''); setGenreId('all'); setSortBy('editions'); }}
            >
              Reset
            </button>
          </div>
        </div>

        {error ? (
          <div className="error-state" role="alert">
            <strong>Live catalogue unavailable.</strong>
            <p>{error}</p>
            <p>No synthetic sample catalogue is substituted when the live archive is unreachable.</p>
          </div>
        ) : null}

        {!error && displayedBooks.length === 0 ? (
          <div className="empty-state">
            No live titles match that search. Try clearing a filter or searching another author.
          </div>
        ) : null}

        <div className="book-grid">
          {displayedBooks.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>

        {hasMore ? (
          <div className="load-more-wrap">
            <button
              className="button button-quiet"
              type="button"
              disabled={loading}
              onClick={() => void loadMore()}
            >
              {loading ? 'Loading more titles…' : 'Load more copyright-free books'}
            </button>
          </div>
        ) : null}
      </section>

      <p className="muted-small catalog-footnote">
        Live sources: Open Library pre-1928 public-domain works, Project Gutenberg full-chapter
        editions, &amp; Midnight Library inventory. Edition and territorial rights should still be
        verified before redistribution.
      </p>
    </>
  );
}