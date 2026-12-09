'use client';

import Link from 'next/link';
import { BookCard } from '../components/BookCard';
import { useReadingList } from '../components/ReadingListProvider';

export default function ReadingListPage() {
  const { books, ready } = useReadingList();

  if (!ready) return <p className="muted-small">Loading your reading list…</p>;

  return (
    <section>
      <span className="eyebrow">YOUR PERSONAL SHELF</span>
      <h1 className="page-heading">Your reading list.</h1>
      <p className="section-subtitle">The titles you have tucked away for later.</p>
      {books.length ? <div className="book-grid" style={{ marginTop: 24 }}>{books.map((book) => <BookCard key={book.id} book={book} />)}</div> : (
        <div className="empty-state" style={{ marginTop: 24 }}>
          <strong>Your shelf is waiting.</strong>
          <p>Save a title from the catalogue and it will appear here on this device.</p>
          <Link href="/" className="button button-gold">Explore the collection</Link>
        </div>
      )}
    </section>
  );
}