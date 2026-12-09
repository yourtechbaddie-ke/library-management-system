'use client';

import { useMemo, useState } from 'react';
import type { Book, Genre } from '../lib/types';
import { BookCard } from './BookCard';

export function CatalogExplorer({ books, genres, error }: { books: Book[]; genres: Genre[]; error?: string }) {
  const [query, setQuery] = useState('');
  const [genreId, setGenreId] = useState('all');

  const filtered = useMemo(() => books.filter((book) => {
    const matchesQuery = [book.title, book.author, book.isbn].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    const matchesGenre = genreId === 'all' || String(book.genreId) === genreId;
    return matchesQuery && matchesGenre;
  }), [books, query, genreId]);

  return (
    <>
      <section className="hero">
        <div>
          <span className="eyebrow">WELCOME TO YOUR READING ROOM</span>
          <h1>Every book holds<br />a world.</h1>
          <p>Wander through the shelves, discover a new perspective and find the story you did not know you needed.</p>
        </div>
        <aside className="hero-note">“A library is not a luxury but one of the necessities of life.”<br /><span className="eyebrow">— HENRY WARD BEECHER</span></aside>
      </section>
      <section className="stats-row" aria-label="Library statistics">
        <article className="stat-card"><small>BOOKS IN THE COLLECTION</small><strong>{books.length}</strong><span>Stories waiting to be found</span></article>
        <article className="stat-card"><small>AVAILABLE COPIES</small><strong>{books.reduce((total, book) => total + Math.max(0, Number(book.availableCopies ?? book.copies ?? 0)), 0)}</strong><span>Ready for their next reader</span></article>
        <article className="stat-card"><small>GENRE COLLECTIONS</small><strong>{genres.length}</strong><span>Different worlds to explore</span></article>
      </section>
      <section>
        <div className="catalogue-toolbar">
          <div><span className="eyebrow">THE LIBRARY SHELVES</span><h2 className="section-title">The collection</h2><p className="section-subtitle">{filtered.length} {filtered.length === 1 ? 'title' : 'titles'} available to explore</p></div>
          <div className="filter-controls">
            <input className="field search-field" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, author or ISBN…" aria-label="Search the catalogue" />
            <select className="filter-select" value={genreId} onChange={(event) => setGenreId(event.target.value)} aria-label="Filter by genre">
              <option value="all">All genres</option>
              {genres.map((genre) => <option key={genre.id} value={String(genre.id)}>{genre.name}</option>)}
            </select>
          </div>
        </div>
        {error ? <div className="error-state" role="alert"><strong>Live catalogue unavailable.</strong><p>{error}</p><p>The application will not substitute sample books for your real library records. Please refresh when the API is available.</p></div> : null}
        {!error && filtered.length === 0 ? <div className="empty-state">No titles match that search. Try another title or genre.</div> : null}
        <div className="book-grid">{filtered.map((book) => <BookCard key={book.id} book={book} />)}</div>
      </section>
    </>
  );
}