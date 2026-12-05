import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

const API_URL = (import.meta.env.VITE_API_URL || 'https://midnight-library-api.onrender.com/api').replace(/\/$/, '');

export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadBook() {
      if (!API_URL) {
        setError('The API URL is not configured. Set VITE_API_URL in client/.env.');
        setLoading(false);
        return;
      }

      setLoading(true);
      setError('');
      try {
        const response = await fetch(`${API_URL}/books/${encodeURIComponent(id)}`, { signal: controller.signal });
        if (response.status === 404) throw new Error('This book could not be found in the library.');
        if (!response.ok) throw new Error(`The book request failed (HTTP ${response.status}).`);
        const payload = await response.json();
        setBook(payload);
      } catch (requestError) {
        if (requestError.name !== 'AbortError') setError(requestError.message || 'Unable to load this book.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadBook();
    return () => controller.abort();
  }, [id]);

  if (loading) {
    return <main className="page-container state-page"><div className="detail-skeleton" /><p>Opening the book…</p></main>;
  }

  if (error) {
    return (
      <main className="page-container state-page">
        <div className="state-panel error-panel" role="alert">
          <h1>Book unavailable</h1>
          <p>{error}</p>
          <Link className="button button-dark" to="/">Back to catalogue</Link>
        </div>
      </main>
    );
  }

  if (!book) return null;

  return (
    <main className="page-container detail-page">
      <Link className="back-link" to="/">← Back to the collection</Link>
      <article className="detail-layout">
        <div className="detail-cover" aria-label={`Cover of ${book.title}`} style={{ position: 'relative', overflow: 'hidden' }}>
          <img src={`https://covers.openlibrary.org/b/isbn/${encodeURIComponent(book.isbn)}-L.jpg`} alt={`Cover of ${book.title}`} loading="lazy" onError={(event) => { event.currentTarget.style.display = 'none'; }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          <span className="cover-kicker">MIDNIGHT LIBRARY</span>
          <strong>{book.title}</strong>
          <span className="cover-author">{book.author}</span>
          <span className="cover-seal">✦</span>
        </div>
        <div className="detail-copy">
          <span className="eyebrow">{book.genre?.name || 'THE LIBRARY COLLECTION'}</span>
          <h1>{book.title}</h1>
          <p className="detail-author">by {book.author}</p>
          {book.genre?.description && <p className="genre-description">{book.genre.description}</p>}
          <dl className="book-facts">
            <div><dt>Publication year</dt><dd>{book.publishedYear}</dd></div>
            <div><dt>ISBN</dt><dd>{book.isbn}</dd></div>
            <div><dt>Available copies</dt><dd>{book.copies}</dd></div>
            <div><dt>Genre</dt><dd>{book.genre?.name || 'Not specified'}</dd></div>
            <div><dt>Genre ID</dt><dd>{book.genreId}</dd></div>
            <div><dt>Catalogue ID</dt><dd>#{book.id}</dd></div>
            {book.createdAt && <div><dt>Added to catalogue</dt><dd>{new Date(book.createdAt).toLocaleDateString()}</dd></div>}
          </dl>
          <p className="detail-note">A story waiting to be discovered. Visit the library desk for borrowing information.</p>
        </div>
      </article>
    </main>
  );
}
