'use client';

import Link from 'next/link';
import { BookCard } from '../components/BookCard';
import { useAuth } from '../components/AuthProvider';
import { useReadingList } from '../components/ReadingListProvider';

export default function ReadingListPage() {
  const { user } = useAuth();
  const { books, ready, syncing, clear } = useReadingList();

  if (!ready) return <p className="muted-small">Loading your reading list…</p>;

  return (
    <section>
      <div className="catalogue-toolbar" style={{ marginTop: 0 }}>
        <div>
          <span className="eyebrow">YOUR PERSONAL SHELF</span>
          <h1 className="page-heading">Your reading list.</h1>
          <p className="section-subtitle">
            {books.length} {books.length === 1 ? 'title' : 'titles'} tucked away for later
            {user
              ? syncing
                ? ' · Syncing with your cloud shelf…'
                : ' · Synced to your account.'
              : ' · Saved locally in this browser.'}
          </p>
        </div>
        {books.length > 0 ? (
          <button type="button" className="button button-quiet" onClick={clear}>
            Clear reading list
          </button>
        ) : null}
      </div>

      {books.length ? (
        <div className="book-grid" style={{ marginTop: 24 }}>
          {books.map((book) => (
            <BookCard key={book.id} book={book} />
          ))}
        </div>
      ) : (
        <div className="empty-state" style={{ marginTop: 24 }}>
          <strong>Your shelf is waiting.</strong>
          <p>Save any title from the live catalogue and it will appear here immediately.</p>
          <Link href="/" className="button button-gold">
            Explore the collection
          </Link>
        </div>
      )}
    </section>
  );
}