'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { deleteBookReview, upsertBookReview } from '../lib/firestore-data';
import type { Review } from '../lib/types';
import { useAuth } from './AuthProvider';

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very good',
  5: 'Excellent',
};

export function ReviewForm({
  bookId,
  existingReview,
  onSaved,
  onDeleted,
}: {
  bookId: string;
  existingReview?: Review | null;
  onSaved: (review: Review) => void;
  onDeleted: (reviewId: string) => void;
}) {
  const { user, loading } = useAuth();
  const [rating, setRating] = useState(existingReview?.rating ?? 5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [comment, setComment] = useState(existingReview?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    if (existingReview) {
      setRating(existingReview.rating);
      setComment(existingReview.comment ?? '');
    } else {
      setRating(5);
      setComment('');
    }
  }, [existingReview]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      const saved = await upsertBookReview(user, bookId, rating, comment);
      onSaved(saved);
      setMessage(existingReview ? 'Your review was updated.' : 'Your review has been published.');
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Could not save your review.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!user || !existingReview) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      await deleteBookReview(user.id, bookId);
      onDeleted(existingReview.id);
      setRating(5);
      setComment('');
      setMessage('Your review was removed.');
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Could not remove your review.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted-small">Checking your account…</p>;
  if (!user) {
    return (
      <div className="empty-state">
        <p>Sign in to rate this book and share notes with other readers.</p>
        <Link
          className="button button-gold"
          href={`/login?next=${encodeURIComponent(`/books/${bookId}`)}`}
        >
          Sign in to review
        </Link>
      </div>
    );
  }

  const activeStars = hoverRating ?? rating;

  return (
    <form className="review-form" onSubmit={submit}>
      <div>
        <span className="field-label">Your rating</span>
        <div
          className="star-picker"
          role="radiogroup"
          aria-label="Star rating"
          onMouseLeave={() => setHoverRating(null)}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value === 1 ? '' : 's'} — ${RATING_LABELS[value]}`}
              className={value <= activeStars ? 'star-btn active' : 'star-btn'}
              onMouseEnter={() => setHoverRating(value)}
              onClick={() => setRating(value)}
            >
              ★
            </button>
          ))}
          <span className="star-caption">{RATING_LABELS[activeStars]}</span>
        </div>
      </div>

      <label htmlFor="review-comment">
        Your thoughts (optional)
        <textarea
          id="review-comment"
          maxLength={1200}
          rows={4}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="What stayed with you after reading this work?"
        />
      </label>

      <div className="inline-actions">
        <button className="button button-gold" disabled={busy} type="submit">
          {busy ? 'Saving…' : existingReview ? 'Update review' : 'Publish review'}
        </button>
        {existingReview ? (
          <button
            className="button button-danger"
            disabled={busy}
            type="button"
            onClick={() => void handleDelete()}
          >
            Delete review
          </button>
        ) : null}
      </div>

      {message ? (
        <p className={isError ? 'form-feedback error' : 'form-feedback'} role="status">
          {message}
        </p>
      ) : null}
    </form>
  );
}