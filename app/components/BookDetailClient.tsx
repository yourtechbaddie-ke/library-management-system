'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Book, Review, ReviewResponse } from '../lib/types';
import { BorrowButton } from './BorrowButton';
import { RatingStars } from './RatingStars';
import { ReviewForm } from './ReviewForm';
import { useReadingList } from './ReadingListProvider';

const variantFor = (id: string) => ['cover-a','cover-b','cover-c','cover-d','cover-e'][Array.from(id).reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5];

export function BookDetailClient({ book, initialReviews }: { book: Book; initialReviews: ReviewResponse }) {
  const [reviews, setReviews] = useState<Review[]>(initialReviews.data || []);
  const [summary, setSummary] = useState(initialReviews.summary || { averageRating: 0, totalReviews: 0 });
  const { contains, toggle } = useReadingList();
  const saved = contains(book.id);
  const coverVariant = variantFor(book.id);

  function handleSaved(review: Review) {
    setReviews((current) => {
      const next = [review, ...current.filter((item) => item.id !== review.id)];
      setSummary({ totalReviews: next.length, averageRating: Number((next.reduce((sum, item) => sum + item.rating, 0) / next.length).toFixed(2)) });
      return next;
    });
  }

  return <>
    <Link href="/" className="back-link">← Back to the collection</Link>
    <section className="book-detail-grid">
      <div className="book-detail-cover"><div className={`book-cover ${coverVariant}`}>
        <span className="cover-kicker">PUBLIC-DOMAIN COLLECTION</span><strong>{book.title}</strong><span className="cover-author">{book.author}</span>
      </div></div>
      <div className="book-detail-copy">
        <span className="eyebrow">{book.genre?.name || 'PUBLISHED WORK'}</span>
        <h1>{book.title}</h1><p className="author-line">by {book.author}</p>
        <RatingStars rating={summary.averageRating} count={summary.totalReviews} />
        <p className="description">{book.description || 'A published work listed in the live Project Gutenberg catalogue.'}</p>
        <div className="detail-meta">
          <span>Language: {book.languages?.join(', ') || 'Not listed'}</span>
          <span>Source: {book.source || 'Library catalogue'}</span>
          <span>Rights screen: {book.publicDomainCandidate ? 'Public-domain candidate' : 'Review required'}</span>
        </div>
        <div className="detail-actions">
          <BorrowButton bookId={book.id} />
          <button type="button" className="button button-quiet" onClick={() => toggle(book)}>{saved ? '♥ Saved to reading list' : '♡ Save for later'}</button>
        </div>
        {book.publicDomainCandidate && book.fullTextUrl ? <p><a className="back-link" href={book.fullTextUrl} target="_blank" rel="noreferrer">Open the Project Gutenberg book page ↗</a></p> : null}
        {book.ebookUrl ? <p><a className="back-link" href={book.ebookUrl} target="_blank" rel="noreferrer">View the source book record ↗</a></p> : null}
        <p className="muted-small">The rights label is a conservative screening aid, not legal advice. Verify the specific edition and translation rights before copying or redistributing a text.</p>
      </div>
    </section>
    <section className="review-layout">
      <div>
        <span className="eyebrow">FROM THE READING COMMUNITY</span><h2 className="section-title">Reader reviews</h2>
        <p className="section-subtitle">Thoughts and ratings shared by library members.</p>
        <div className="review-list" style={{ marginTop: 17 }}>
          {reviews.length ? reviews.map((review) => <article className="review-item" key={review.id}>
            <div className="review-item-head"><strong>{review.user?.name || 'Library reader'}</strong><RatingStars rating={review.rating} /></div>
            {review.comment ? <p>{review.comment}</p> : <p className="muted-small">This reader left a rating without a written comment.</p>}
            <small className="muted-small">{new Date(review.createdAt).toLocaleDateString()}</small>
          </article>) : <div className="empty-state">No reviews yet. Be the first reader to share an impression.</div>}
        </div>
      </div>
      <div><span className="eyebrow">YOUR PERSPECTIVE</span><h2 className="section-title">Leave a review</h2>
        <p className="section-subtitle">One review per account and book. You can update your rating later.</p>
        <div style={{ marginTop: 17 }}><ReviewForm bookId={book.id} onSaved={handleSaved} /></div>
      </div>
    </section>
  </>;
}