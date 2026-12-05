import { useCallback, useEffect, useState } from 'react';
import BookGrid from '../components/BookGrid.jsx';
import SearchBar from '../components/SearchBar.jsx';

const API_URL = (import.meta.env.VITE_API_URL || 'https://midnight-library-api.onrender.com/api').replace(/\/$/, '');

export default function HomePage() {
  const [genres, setGenres] = useState([]);
  const [genreId, setGenreId] = useState('');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('title');
  const [genreError, setGenreError] = useState('');

  const handleSearch = useCallback((nextSearch) => setSearch(nextSearch), []);

  useEffect(() => {
    if (!API_URL) return undefined;
    const controller = new AbortController();

    async function loadGenres() {
      try {
        const response = await fetch(`${API_URL}/genres`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Genres request failed (HTTP ${response.status}).`);
        const payload = await response.json();
        if (!Array.isArray(payload)) throw new Error('The genres response was not a list.');
        setGenres(payload);
      } catch (error) {
        if (error.name !== 'AbortError') setGenreError(error.message || 'Genres could not be loaded.');
      }
    }

    loadGenres();
    return () => controller.abort();
  }, []);

  return (
    <main className="page-container">
      <section className="hero">
        <div>
          <span className="eyebrow">WELCOME TO YOUR READING ROOM</span>
          <h1>Every book holds <i>a world.</i></h1>
          <p>Wander through the shelves. Find a story that stays with you.</p>
        </div>
        <span className="hero-ornament" aria-hidden="true">✳</span>
      </section>

      <section className="catalogue-section" aria-labelledby="catalogue-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">THE LIBRARY SHELVES</span>
            <h2 id="catalogue-heading">Explore the collection</h2>
          </div>
          <span className="collection-note">A LITTLE SOMETHING FOR EVERY READER</span>
        </div>

        <div className="catalogue-toolbar">
          <SearchBar onSearch={handleSearch} />
          <label className="filter-control">
            <span>Genre</span>
            <select value={genreId} onChange={(event) => setGenreId(event.target.value)} aria-label="Filter by genre">
              <option value="">All genres</option>
              {genres.map((genre) => <option key={genre.id} value={genre.id}>{genre.name}</option>)}
            </select>
          </label>
          <label className="filter-control sort-control">
            <span>Sort by</span>
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort books">
              <option value="title">Title</option>
              <option value="author">Author</option>
            </select>
          </label>
        </div>

        {genreError && <p className="inline-warning" role="status">{genreError} The genre filter may be unavailable.</p>}
        <BookGrid genreId={genreId} search={search} sortBy={sortBy} />
      </section>
    </main>
  );
}
