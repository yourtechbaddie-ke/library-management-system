'use client';

import { FormEvent, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import { useAuth } from './AuthProvider';
import type { Review } from '../lib/types';

export function ReviewForm({ bookId, onSaved }: { bookId: number; onSaved: (review: Review) => void }) {
  const { user, loading } = useAuth();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const review = await apiFetch<Review>(\`/reviews/book/\${bookId}\`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment: comment.trim() || undefined }),
      });
      onSaved(review);
      setMessage('Your review has been saved.');
      setComment('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save your review.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted-small">Checking your account…</p>;
  if (!user) return <p className="muted-small">Sign in as a patron to leave a review.</p>;
  if (user.role !== 'PATRON') return <p className="muted-small">Reviews are submitted from patron accounts.</p>;

  return (
    <form className="review-form" onSubmit={submit}>
      <label htmlFor="review-rating">Your rating</label>
      <select id="review-rating" value={rating} onChange={(event) => setRating(Number(event.target.value))}>
        <option value={5}>★★★★★ — Excellent</option>
        <option value={4}>★★★★☆ — Very good</option>
        <option value={3}>★★★☆☆ — Good</option>
        <option value={2}>★★☆☆☆ — Fair</option>
        <option value={1}>★☆☆☆☆ — Poor</option>
      </select>
      <label htmlFor="review-comment">Your thoughts (optional)</label>
      <textarea id="review-comment" maxLength={1200} rows={4} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="What stayed with you after reading this book?" />
      <button className="button button-gold" disabled={busy} type="submit">{busy ? 'Saving…' : 'Publish review'}</button>
      {message ? <p className="form-feedback" role="status">{message}</p> : null}
    </form>
  );
}