import { useCallback, useEffect, useMemo, useState } from 'react';
import BookCard from './BookCard.jsx';

const API_URL = (import.meta.env.VITE_API_URL || 'https://midnight-library-api.onrender.com/api').replace(/\/$/, '');

export default function BookGrid({ genreId, search, sortBy = 'title' }) {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBooks = useCallback(async (signal) => {
    if (!API_URL) {
      setError('The API URL is not configured. Set VITE_API_URL in client/.env and restart Vite.');
      setBooks([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (genreId) params.set('genreId', String(genreId));
    if (search) params.set('search', search);
    params.set('limit', '100');

    try {
      const response = await fetch(`${API_URL}/books?${params.toString()}`, { signal });
      if (!response.ok) {
        throw new Error(`The catalogue request failed (HTTP ${response.status}).`);
      }

      const payload = await response.json();
      const records = Array.isArray(payload) ? payload : payload?.data;
      if (!Array.isArray(records)) {
        throw new Error('The catalogue returned an unexpected response.');
      }
      setBooks(records);
    } catch (requestError) {
      if (requestError.name !== 'AbortError') {
        setError(requestError.message || 'Unable to load the catalogue. Please try again.');
        setBooks([]);
      }
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [genreId, search]);

  useEffect(() => {
    const controller = new AbortController();
    loadBooks(controller.signal);
    return () => controller.abort();
  }, [loadBooks]);

  const sortedBooks = useMemo(() => {
    return [...books].sort((a, b) => {
      const left = String(a?.[sortBy] ?? '').toLocaleLowerCase();
      const right = String(b?.[sortBy] ?? '').toLocaleLowerCase();
      return left.localeCompare(right);
    });
  }, [books, sortBy]);

  if (loading) {
    return (
      <div className="book-grid" aria-label="Loading books" aria-busy="true">
        {Array.from({ length: 8 }, (_, index) => <div className="book-skeleton" key={index} />)}
      </div>
    );
  }

  if (error) {
    return (
      <div className="state-panel error-panel" role="alert">
        <span className="state-icon">!</span>
        <h2>We couldn’t reach the shelves.</h2>
        <p>{error}</p>
        <button className="button button-dark" type="button" onClick={() => {
          const controller = new AbortController();
          loadBooks(controller.signal);
        }}>Try again</button>
      </div>
    );
  }

  if (sortedBooks.length === 0) {
    return (
      <div className="state-panel">
        <span className="state-icon">⌕</span>
        <h2>No books found</h2>
        <p>Try another title, author, or genre to continue exploring.</p>
      </div>
    );
  }

  return (
    <div className="book-grid">
      {sortedBooks.map((book) => <BookCard key={book.id} book={book} />)}
    </div>
  );
}
