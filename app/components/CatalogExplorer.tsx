'use client';

import { useEffect, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import type { Book, Genre } from '../lib/types';
import { BookCard } from './BookCard';

type BookList = { data: Book[]; meta?: { total: number; page: number; limit: number; totalPages: number } };

export function CatalogExplorer({ books, genres, initialMeta, error: initialError }: {
  books: Book[]; genres: Genre[]; initialMeta?: BookList['meta']; error?: string;
}) {
  const [query, setQuery] = useState('');
  const [genreId, setGenreId] = useState('all');
  const [results, setResults] = useState(books);
  const [page, setPage] = useState(initialMeta?.page || 1);
  const [totalPages, setTotalPages] = useState(initialMeta?.totalPages || 1);
  const [total, setTotal] = useState(initialMeta?.total || books.length);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError || '');

  useEffect(() => {
    let active = true;
    if (!query.trim() && genreId === 'all') {
      setLoading(false);
      setResults(books);
      setPage(initialMeta?.page || 1);
      setTotalPages(initialMeta?.totalPages || 1);
      setTotal(initialMeta?.total || books.length);
      setError(initialError || '');
      return () => { active = false; };
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ page: '1', limit: '32' });
        if (query.trim()) params.set('search', query.trim());
        if (genreId !== 'all') params.set('genreId', genreId);
        const response = await apiFetch<BookList>('/books?' + params.toString());
        if (!active) return;
        setResults(response.data || []);
        setPage(response.meta?.page || 1);
        setTotalPages(response.meta?.totalPages || 1);
        setTotal(response.meta?.total || response.data.length);
        setError('');
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Live catalogue search failed.');
      } finally {
        if (active) setLoading(false);
      }
    }, 350);

    return () => { active = false; clearTimeout(timer); };
  }, [query, genreId, books, initialMeta, initialError]);

  async function loadMore() {
    if (loading || page >= totalPages) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page + 1), limit: '32' });
      if (query.trim()) params.set('search', query.trim());
      if (genreId !== 'all') params.set('genreId', genreId);
      const response = await apiFetch<BookList>('/books?' + params.toString());
      setResults((current) => {
        const ids = new Set(current.map((book) => book.id));
        return [...current, ...(response.data || []).filter((book) => !ids.has(book.id))];
      });
      setPage(response.meta?.page || page + 1);
      setTotalPages(response.meta?.totalPages || totalPages);
      setTotal(response.meta?.total || total);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load more titles.');
    } finally { setLoading(false); }
  }

  return <>
    <section className="hero">
      <div>
        <span className="eyebrow">WELCOME TO YOUR READING ROOM</span>
        <h1>Every book holds<br />a world.</h1>
        <p>Discover real, published public-domain books from the live Project Gutenberg catalogue.</p>
      </div>
      <aside className="hero-note">“A library is not a luxury but one of the necessities of life.”<br /><span className="eyebrow">— HENRY WARD BEECHER</span></aside>
    </section>
    <section className="stats-row" aria-label="Library statistics">
      <article className="stat-card"><small>LIVE TITLES LOADED</small><strong>{results.length}</strong><span>Fetched from the external catalogue</span></article>
      <article className="stat-card"><small>OPEN-ACCESS CANDIDATES</small><strong>{results.filter((book) => book.publicDomainCandidate).length}</strong><span>Rights-screened metadata records</span></article>
      <article className="stat-card"><small>SUBJECTS</small><strong>{genres.length}</strong><span>Subjects from published books</span></article>
    </section>
    <section>
      <div className="catalogue-toolbar">
        <div><span className="eyebrow">THE LIVE CATALOGUE</span><h2 className="section-title">Published works</h2><p className="section-subtitle">{total.toLocaleString()} live catalogue results {loading ? '· searching…' : ''}</p></div>
        <div className="filter-controls">
          <input className="field search-field" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search all published titles and authors…" aria-label="Search the live catalogue" />
          <select className="filter-select" value={genreId} onChange={(event) => setGenreId(event.target.value)} aria-label="Filter by subject">
            <option value="all">All subjects</option>
            {genres.map((genre) => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
          </select>
        </div>
      </div>
      {error ? <div className="error-state" role="alert"><strong>Live catalogue unavailable.</strong><p>{error}</p><p>No sample catalogue is substituted when the external source is unavailable.</p></div> : null}
      {!error && results.length === 0 ? <div className="empty-state">No live titles match that search. Try another title or subject.</div> : null}
      <div className="book-grid">{results.map((book) => <BookCard key={book.id} book={book} />)}</div>
      {page < totalPages ? <div style={{ display: 'flex', justifyContent: 'center', marginTop: 28 }}>
        <button className="button button-quiet" type="button" disabled={loading} onClick={() => void loadMore()}>{loading ? 'Loading…' : 'Load more published titles'}</button>
      </div> : null}
    </section>
    <p className="muted-small">Catalogue source: Project Gutenberg metadata via Gutendex. Public-domain screening is conservative; edition, translation and territorial rights must still be checked before reusing full texts or cover art.</p>
  </>;
}