'use client';

import Link from 'next/link';
import type { Book } from '../lib/types';
import { useReadingList } from './ReadingListProvider';

export function BookCard({ book }: { book: Book }) {
  const { contains, toggle } = useReadingList();
  const saved = contains(book.id);
  const coverVariant = ['cover-a', 'cover-b', 'cover-c', 'cover-d', 'cover-e'][book.id % 5];

  return (
    <article className="book-card">
      <div className={`book-cover ${coverVariant}`}>
        <span className="cover-kicker">MIDNIGHT LIBRARY</span>
        <strong>{book.title}</strong>
        <span className="cover-author">{book.author}</span>
        <button
          type="button"
          className={saved ? 'cover-save saved' : 'cover-save'}
          aria-label={saved ? `Remove ${book.title} from reading list` : `Save ${book.title} to reading list`}
          onClick={() => toggle(book)}
        >{saved ? '♥' : '♡'}</button>
      </div>
      <div className="book-card-meta">
        <span className="eyebrow">{book.genre?.name || 'Library collection'}</span>
        <h3><Link href={`/books/${book.id}`}>{book.title}</Link></h3>
        <p>{book.author}</p>
        <div className="book-card-foot"><span>{book.publishedYear}</span><span>{(book.availableCopies ?? book.copies) > 0 ? `${book.availableCopies ?? book.copies} available` : 'Currently unavailable'}</span></div>
      </div>
    </article>
  );
}