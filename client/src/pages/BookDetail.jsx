import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import BookCover from '../components/BookCover.jsx';

const API_URL = (import.meta.env.VITE_API_URL || 'https://midnight-library-api.onrender.com/api').replace(/\\/$/, '');

export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [googlePreview, setGooglePreview] = useState(null);
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function loadPreview(isbn) {
      if (!isbn) return;
      try {
        const query = new URLSearchParams({ q: `isbn:${isbn}`, maxResults: '1' });
        const response = await fetch(`https://www.googleapis.com/books/v1/volumes?${query}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Preview lookup failed (HTTP ${response.status}).`);
        const payload = await response.json();
        const volume = payload.items?.[0]?.volumeInfo;
        if (volume?.previewLink && !controller.signal.aborted) setGooglePreview(volume.previewLink);
      } catch (requestError) {
        if (requestError.name !== 'AbortError' && !controller.signal.aborted) setPreviewError(true);
      }
    }

    async function loadBook() {
      setLoading(true);
      setError('');
      setBook(null);
      setGooglePreview(null);
      setPreviewError(false);

      if (!API_URL) {
        setError('The API URL is not configured. Set VITE_API_URL in client/.env.');
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_URL}/books/${encodeURIComponent(id)}`, {
          signal: controller.signal,
        });
        if (response.status === 404) throw new Error('This book could not be found in the library.');
        if (!response.ok) throw new Error(`The book request failed (HTTP ${response.status}).`);
        const payload = await response.json();
        if (!payload || typeof payload !== 'object' || !payload.id) {
          throw new Error('The library returned an invalid book record.');
        }
        if (controller.signal.aborted) return;
        setBook(payload);
        setLoading(false);

        // Third-party preview lookup must never delay opening the book page.
        void loadPreview(payload.isbn);
      } catch (requestError) {
        if (requestError.name !== 'AbortError' && !controller.signal.aborted) {
          setError(requestError.message || 'Unable to load this book.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadBook();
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

  const parseJson = (value) => {
    try { return value ? JSON.parse(value) : []; } catch { return []; }
  };
  const contents = parseJson(book.tableOfContents);
  const summaries = parseJson(book.chapterSummaries);

  return (
    <main className="page-container detail-page">
      <Link className="back-link" to="/">← Back to the collection</Link>
      <article className="detail-layout">
        <BookCover book={book} className="detail-cover" />
        <div className="detail-copy">
          <span className="eyebrow">{book.genre?.name || 'THE LIBRARY COLLECTION'}</span>
          <h1>{book.title}</h1>
          <p className="detail-author">by {book.author}</p>
          {book.description && <section className="reader-section"><h2>About this book</h2><p className="genre-description">{book.description}</p></section>}
          <section className="reader-section reading-options">
            <h2>Read or preview</h2>
            {book.rightsStatus === 'PUBLIC_DOMAIN' && book.fullTextUrl ? (
              <a className="button button-dark" href={book.fullTextUrl} target="_blank" rel="noreferrer">Read the complete book</a>
            ) : googlePreview ? (
              <a className="button button-dark" href={googlePreview} target="_blank" rel="noreferrer">Open publisher preview</a>
            ) : (
              <a className="text-link" href={`https://books.google.com/books?vid=ISBN${encodeURIComponent(book.isbn || '')}`} target="_blank" rel="noreferrer">Check for a legal reading preview</a>
            )}
            {book.readingPreview && <blockquote className="reading-excerpt">“{book.readingPreview}”<small>Excerpt · <a href={book.contentSourceUrl || book.fullTextUrl || 'https://www.gutenberg.org/'} target="_blank" rel="noreferrer">Source</a></small></blockquote>}
            {book.rightsStatus === 'PUBLIC_DOMAIN' && <p className="rights-note">Public-domain text source: Project Gutenberg. Availability and reuse rights may vary by country and edition.</p>}
            {previewError && <p className="rights-note">Preview availability could not be checked right now. You can still use the legal preview search link.</p>}
          </section>
          {contents.length > 0 && <section className="reader-section"><h2>Table of contents</h2><ol className="chapter-list">{contents.map((chapter) => <li key={chapter.chapter}><span>Chapter {chapter.chapter}</span>{chapter.title}</li>)}</ol></section>}
          {summaries.length > 0 && <section className="reader-section"><h2>Chapter summaries</h2><div className="chapter-summaries">{summaries.map((chapter) => <article key={chapter.chapter}><h3>Chapter {chapter.chapter}: {chapter.title}</h3><p>{chapter.summary}</p></article>)}</div></section>}
          <dl className="book-facts">
            <div><dt>Publication year</dt><dd>{book.publishedYear}</dd></div>
            <div><dt>ISBN</dt><dd>{book.isbn}</dd></div>
            <div><dt>Available copies</dt><dd>{book.copies}</dd></div>
            <div><dt>Genre</dt><dd>{book.genre?.name || 'Not specified'}</dd></div>
            <div><dt>Catalogue ID</dt><dd>#{book.id}</dd></div>
            {book.createdAt && <div><dt>Added to catalogue</dt><dd>{new Date(book.createdAt).toLocaleDateString()}</dd></div>}
          </dl>
          <p className="detail-note">A story waiting to be discovered. Visit the library desk for borrowing information.</p>
        </div>
      </article>
    </main>
  );
}
