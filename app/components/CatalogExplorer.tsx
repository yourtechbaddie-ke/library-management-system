'use client';

import { useMemo, useState } from 'react';
import type { Book, Genre } from '../lib/types';
import { BookCard } from './BookCard';

export function CatalogExplorer({ books, genres, error }: { books: Book[]; genres: Genre[]; error?: string }) {
  const [query, setQuery] = useState('');
  const [genreId, setGenreId] = useState('all');

  const filtered = useMemo(() => books.filter((book) => {
    const matchesQuery = [book.title, book.author, book.isbn, ...(book.subjects || [])].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    const matchesGenre = genreId === 'all' || book.genreId === genreId;
    return matchesQuery && matchesGenre;
  }), [books, query, genreId]);

  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">WELCOME TO YOUR READING ROOM</span>
          <h1>Every book holds<br />a world.</h1>
          <p>Discover real, published public-domain books from the live Project Gutenberg catalogue.</p>
        </div>
        <aside className="hero-note">“A library is not a luxury but one of the necessities of life.”<br /><span className="eyebrow">— HENRY WARD BEECHER</span></aside>
      </section>
      <section className="stats-row" aria-label="Library statistics">
        <article className="stat-card"><small>LIVE TITLES LOADED</small><strong>{books.length}</strong><span>Fetched from the external catalogue</span></article>
        <article className="stat-card"><small>OPEN-ACCESS CANDIDATES</small><strong>{books.filter((book) => book.publicDomainCandidate).length}</strong><span>Rights-screened metadata records</span></article>
        <article className="stat-card"><small>SUBJECTS</small><strong>{genres.length}</strong><span>Subjects from published books</span></article>
      </section>
      <section>
        <div className="catalogue-toolbar">
          <div><span className="eyebrow">THE LIVE CATALOGUE</span><h2 className="section-title">Published works</h2><p className="section-subtitle">{filtered.length} {filtered.length === 1 ? 'title' : 'titles'} currently shown</p></div>
          <div className="filter-controls">
            <input className="field search-field" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, author or subject…" aria-label="Search the catalogue" />
            <select className="filter-select" value={genreId} onChange={(event) => setGenreId(event.target.value)} aria-label="Filter by subject">
              <option value="all">All subjects</option>
              {genres.map((genre) => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
            </select>
          </div>
        </div>
        {error ? <div className="error-state" role="alert"><strong>Live catalogue unavailable.</strong><p>{error}</p><p>No sample catalogue is substituted when the external source is unavailable.</p></div> : null}
        {!error && filtered.length === 0 ? <div className="empty-state">No live titles match that search. Try another title or subject.</div> : null}
        <div className="book-grid">{filtered.map((book) => <BookCard key={book.id} book={book} />)}</div>
      </section>
      <p className="muted-small">Catalogue source: Project Gutenberg metadata via Gutendex. Public-domain screening is conservative, but edition, translation and territorial rights must still be checked before reusing full texts or cover art.</p>
    </>
  );
}