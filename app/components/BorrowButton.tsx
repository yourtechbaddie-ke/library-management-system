'use client';

import { useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../lib/api-client';
import { useAuth } from './AuthProvider';

export function BorrowButton({ bookId, availableCopies }: { bookId: number; availableCopies: number }) {
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function requestBook() {
    setBusy(true);
    setMessage('');
    try {
      await apiFetch('/borrow-requests', {
        method: 'POST',
        body: JSON.stringify({ bookIds: [bookId] }),
      });
      setMessage('Your borrow request has been sent to the librarian.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not submit your request.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <span className="muted-small">Checking account…</span>;
  if (!user) return <Link className="button button-gold" href="/login">Sign in to request this book</Link>;
  if (user.role !== 'PATRON') return <span className="muted-small">Librarian accounts cannot submit patron borrow requests.</span>;

  return (
    <div className="action-stack">
      <button className="button button-gold" type="button" disabled={busy || availableCopies < 1} onClick={requestBook}>
        {busy ? 'Sending request…' : availableCopies < 1 ? 'No copies available' : 'Request to borrow'}
      </button>
      {message ? <p className="form-feedback" role="status">{message}</p> : null}
    </div>
  );
}