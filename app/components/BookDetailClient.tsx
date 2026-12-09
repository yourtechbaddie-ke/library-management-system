'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Book, Review, ReviewResponse } from '../lib/types';
import { BorrowButton } from './BorrowButton';
import { RatingStars } from './RatingStars';
import { ReviewForm } from './ReviewForm';
import { useReadingList } from './ReadingListProvider';

export function BookDetailClient({ book, initialReviews }: { book: Book; initialReviews: ReviewResponse }) {
  const [reviews, setReviews] = useState<Review[]>(initialReviews.data || []);
  const [summary, setSummary] = useState(initialReviews.summary || { averageRating: 0, totalReviews: 0 });
  const { contains, toggle } = useReadingList();
  const saved = contains(book.id);
  const coverVariant = ['cover-a', 'cover-b', 'cover-c', 'cover-d', 'cover-e'][book.id % 5];

  function handleSaved(review: Review) {
    setReviews((current) => {
      const next = [review, ...current.filter((item) => item.id !== review.id)];
      setSummary({
        totalReviews: next.length,
        averageRating: Number((next.reduce((sum, item) => sum + item.rating, 0) / next.length).toFixed(2)),
      });
      return next;
    });
  }

  return (
    <>
      <Link href="/" className="back-link">← Back to the collection</Link>
      <section className="book-detail-grid">
        <div className="book-detail-cover">
          <div className={`book-cover ${coverVariant}`}>
            <span className="cover-kicker">MIDNIGHT LIBRARY</span>
            <strong>{book.title}</strong>
            <span className="cover-author">{book.author}</span>
          </div>
        </div>
        <div className="book-detail-copy">
          <span className="eyebrow">{book.genre?.name || 'THE LIBRARY COLLECTION'}</span>
          <h1>{book.title}</h1>
          <p className="author-line">by {book.author}</p>
          <RatingStars rating={summary.averageRating} count={summary.totalReviews} />
          <p className="description">{book.description || 'This title is part of the Midnight Library collection. Explore its details, check availability and share your reading experience with the community.'}</p>
          <div className="detail-meta">
            <span>Published {book.publishedYear}</span>
            <span>ISBN {book.isbn}</span>
            <span>{(book.availableCopies ?? book.copies) > 0 ? `${book.availableCopies ?? book.copies} copies available` : 'No copies currently available'}</span>
          </div>
          <div className="detail-actions">
            <BorrowButton bookId={book.id} availableCopies={book.availableCopies ?? book.copies} />
            <button type="button" className="button button-quiet" onClick={() => toggle(book)}>
              {saved ? '♥ Saved to reading list' : '♡ Save for later'}
            </button>
          </div>
          {book.readingPreview ? <section className="panel"><span className="eyebrow">READING PREVIEW</span><p>{book.readingPreview}</p></section> : null}
          {book.rightsStatus === 'PUBLIC_DOMAIN' && book.fullTextUrl ? (
            <p><a className="back-link" href={book.fullTextUrl} target="_blank" rel="noreferrer">Read the public-domain text ↗</a></p>
          ) : null}
        </div>
      </section>

      <section className="review-layout">
        <div>
          <span className="eyebrow">FROM THE READING COMMUNITY</span>
          <h2 className="section-title">Reader reviews</h2>
          <p className="section-subtitle">Thoughts and ratings shared by library members.</p>
          <div className="review-list" style={{ marginTop: 17 }}>
            {reviews.length ? reviews.map((review) => (
              <article className="review-item" key={review.id}>
                <div className="review-item-head">
                  <strong>{review.user?.name || 'Library reader'}</strong>
                  <RatingStars rating={review.rating} />
                </div>
                {review.comment ? <p>{review.comment}</p> : <p className="muted-small">This reader left a rating without a written comment.</p>}
                <small className="muted-small">{new Date(review.createdAt).toLocaleDateString()}</small>
              </article>
            )) : <div className="empty-state">No reviews yet. Be the first reader to share an impression.</div>}
          </div>
        </div>
        <div>
          <span className="eyebrow">YOUR PERSPECTIVE</span>
          <h2 className="section-title">Leave a review</h2>
          <p className="section-subtitle">One review per account and book. You can update your rating later.</p>
          <div style={{ marginTop: 17 }}>
            <ReviewForm bookId={book.id} onSaved={handleSaved} />
          </div>
        </div>
      </section>
    </>
  );
}