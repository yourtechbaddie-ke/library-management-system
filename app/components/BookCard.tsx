'use client';

import Link from 'next/link';
import type { Book } from '../lib/types';
import { useReadingList } from './ReadingListProvider';

const variantFor = (id: string) => ['cover-a','cover-b','cover-c','cover-d','cover-e'][Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5];

export function BookCard({ book }: { book: Book }) {
  const { contains, toggle } = useReadingList();
  const saved = contains(book.id);
  const coverVariant = variantFor(book.id);

  return (
    <article className="book-card">
      <div className={`book-cover ${coverVariant}`}>
        <span className="cover-kicker">PUBLIC-DOMAIN COLLECTION</span>
        <strong>{book.title}</strong>
        <span className="cover-author">{book.author}</span>
        <button type="button" className={saved ? 'cover-save saved' : 'cover-save'}
          aria-label={saved ? `Remove ${book.title} from reading list` : `Save ${book.title} to reading list`}
          onClick={() => toggle(book)}>{saved ? '♥' : '♡'}</button>
      </div>
      <div className="book-card-meta">
        <span className="eyebrow">{book.genre?.name || 'Published work'}</span>
        <h3><Link href={`/books/${encodeURIComponent(book.id)}`}>{book.title}</Link></h3>
        <p>{book.author}</p>
        <div className="book-card-foot"><span>{book.languages?.join(', ') || 'Language not listed'}</span><span>{book.digitalAccess ? 'Free digital edition' : (book.copies ?? 0) + ' copies'}</span></div>
      </div>
    </article>
  );
}