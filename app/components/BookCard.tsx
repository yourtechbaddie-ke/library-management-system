'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Book } from '../lib/types';
import { useReadingList } from './ReadingListProvider';

const variantFor = (id: string) =>
  ['cover-a', 'cover-b', 'cover-c', 'cover-d', 'cover-e'][
    Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5
  ];

export function BookCard({ book }: { book: Book }) {
  const { contains, toggle } = useReadingList();
  const saved = contains(book.id);
  const coverVariant = variantFor(book.id);
  const [coverFailed, setCoverFailed] = useState(false);
  const showPhotoCover = Boolean(book.coverUrl) && !coverFailed;
  const href = `/books/${encodeURIComponent(book.id)}`;

  return (
    <article className="book-card">
      <div className={`book-cover ${coverVariant} ${showPhotoCover ? 'has-photo' : ''}`}>
        <Link href={href} className="cover-link" aria-label={`Inspect ${book.title}`}>
          {showPhotoCover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={book.coverUrl!}
              alt={`Cover of ${book.title}`}
              className="cover-image"
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <>
              <span className="cover-kicker">
                {book.publicDomainCandidate ? 'PUBLIC-DOMAIN CANDIDATE' : 'LIBRARY COLLECTION'}
              </span>
              <strong>{book.title}</strong>
              <span className="cover-author">{book.author}</span>
            </>
          )}
        </Link>
        <button
          type="button"
          className={saved ? 'cover-save saved' : 'cover-save'}
          aria-label={saved ? `Remove ${book.title} from reading list` : `Save ${book.title} to reading list`}
          onClick={() => toggle(book)}
        >
          {saved ? '♥' : '♡'}
        </button>
      </div>

      <div className="book-card-meta">
        <span className="eyebrow">
          {book.genre?.name || 'Published work'}
          {book.publishedYear ? ` · ${book.publishedYear}` : ''}
          {book.source?.includes('screened 50-book shelf') ? ' · GUTENBERG 50' : ''}
        </span>
        <h3>
          <Link href={href}>{book.title}</Link>
        </h3>
        <p className="book-author">{book.author}</p>
        <div className="book-card-foot">
          <span>{book.editionCount ? `${book.editionCount.toLocaleString()} editions` : book.languages?.join(', ') || 'English'}</span>
          <span>
            {book.source?.includes('Inventory')
              ? `${book.availableCopies ?? book.copies ?? 1} copies`
              : 'Open edition'}
          </span>
        </div>
      </div>
    </article>
  );
}