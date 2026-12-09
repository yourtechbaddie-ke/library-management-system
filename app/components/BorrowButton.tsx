'use client';

import Link from 'next/link';
import { useState } from 'react';
import { createBorrowRequest } from '../lib/firestore-data';
import type { Book } from '../lib/types';
import { useAuth } from './AuthProvider';

export function BorrowButton({ book }: { book: Book }) {
  const { user, loading } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  async function requestBook() {
    if (!user) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      await createBorrowRequest(user, book);
      setMessage('Your access request has been recorded in My Library.');
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Could not submit your request.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <span className="muted-small">Checking account…</span>;
  if (!user) {
    return (
      <Link
        className="button button-gold"
        href={`/login?next=${encodeURIComponent(`/books/${book.id}`)}`}
      >
        Sign in to request access
      </Link>
    );
  }

  return (
    <div className="action-stack">
      <button
        className="button button-gold"
        type="button"
        disabled={busy}
        onClick={() => void requestBook()}
      >
        {busy ? 'Sending request…' : 'Request access'}
      </button>
      {message ? (
        <p className={isError ? 'form-feedback error' : 'form-feedback'} role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}