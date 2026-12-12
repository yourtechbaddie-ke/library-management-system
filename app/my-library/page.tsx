'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  listUserBookings,
  listUserBorrowRequests,
  updateBookingStatus,
} from '../lib/firestore-data';
import type { BorrowRequestRecord, SpaceBooking } from '../lib/types';
import { useAuth } from '../components/AuthProvider';

function friendlyPageError(cause: unknown, fallback: string) {
  const message = cause instanceof Error ? cause.message : '';
  if (message.toLowerCase().includes('missing or insufficient permissions')) {
    return fallback;
  }
  return message || fallback;
}

export default function MyLibraryPage() {
  const { user, loading } = useAuth();
  const [borrows, setBorrows] = useState<BorrowRequestRecord[]>([]);
  const [bookings, setBookings] = useState<SpaceBooking[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setBusy(true);
    setError('');
    try {
      const [borrowData, bookingData] = await Promise.all([
        listUserBorrowRequests(user.id),
        listUserBookings(user.id),
      ]);
      setBorrows(borrowData);
      setBookings(bookingData);
    } catch (cause) {
      setError(friendlyPageError(cause, 'Your library activity is temporarily unavailable. Please try again.'));
    } finally {
      setBusy(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function cancelBooking(bookingId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateBookingStatus(bookingId, 'CANCELLED');
      setNotice('Reservation cancelled.');
      await load();
    } catch (cause) {
      setError(friendlyPageError(cause, 'We could not cancel that reservation. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="muted-small">Checking your account…</p>;
  if (!user) {
    return (
      <div className="panel">
        <span className="eyebrow">MEMBER AREA</span>
        <h1 className="page-heading">Your library.</h1>
        <p>Sign in to view your borrow requests, due dates, and study-space reservations.</p>
        <Link className="button button-gold" href="/login?next=/my-library">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <section>
      <span className="eyebrow">YOUR MEMBER ACCOUNT</span>
      <h1 className="page-heading">Your library.</h1>
      <p className="section-subtitle">
        Welcome, {user.name}. Track your book access requests and room bookings on your library
        account.
      </p>

      <div className="stats-row" style={{ marginTop: 22 }}>
        <article className="stat-card">
          <small>ACCESS REQUESTS</small>
          <strong>{borrows.length}</strong>
          <span>Your book requests and status</span>
        </article>
        <article className="stat-card">
          <small>SPACE BOOKINGS</small>
          <strong>{bookings.length}</strong>
          <span>Your upcoming and past visits</span>
        </article>
        <article className="stat-card">
          <small>ACCOUNT LEVEL</small>
          <strong style={{ fontSize: 21 }}>{user.role}</strong>
          <span>Verified member access</span>
        </article>
      </div>

      {error ? (
        <div className="error-state" role="alert">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="panel" role="status">
          {notice}
        </div>
      ) : null}

      <div className="catalogue-toolbar">
        <div>
          <span className="eyebrow">ACCESS ACTIVITY</span>
          <h2 className="section-title">Book requests</h2>
        </div>
        <button className="button button-quiet" onClick={() => void load()} disabled={busy}>
          {busy ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <div className="data-list">
        {borrows.length ? (
          borrows.map((item) => (
            <article className="data-row" key={item.id}>
              <div>
                <strong>
                  <Link href={`/books/${encodeURIComponent(item.bookId)}`}>
                    {item.book?.title || item.bookTitle || 'Published book'}
                  </Link>
                </strong>
                <small>
                  {item.book?.author || item.bookAuthor || 'Author details unavailable'} · Requested{' '}
                  {new Date(item.requestedAt).toLocaleDateString()}
                </small>
                {item.dueDate ? (
                  <small>
                    Due {new Date(item.dueDate).toLocaleDateString()} · Fine KES{' '}
                    {Number(item.fineAmount || 0).toFixed(2)}
                  </small>
                ) : null}
              </div>
              <div className="inline-actions">
                {item.book?.ebookUrl || item.bookEbookUrl ? (
                  <a
                    className="back-link"
                    style={{ margin: 0 }}
                    href={item.book?.ebookUrl || item.bookEbookUrl || '#'}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open record ↗
                  </a>
                ) : null}
                <span className={`status-tag ${item.status.toLowerCase()}`}>{item.status}</span>
              </div>
            </article>
          ))
        ) : (
          <div className="empty-state">
            You have not submitted an access request yet.{' '}
            <Link className="back-link" style={{ margin: 0 }} href="/">
              Explore the live catalogue.
            </Link>
          </div>
        )}
      </div>

      <div className="catalogue-toolbar">
        <div>
          <span className="eyebrow">YOUR RESERVATIONS</span>
          <h2 className="section-title">Study-space bookings</h2>
        </div>
        <Link className="button button-gold" href="/spaces">
          Book a space
        </Link>
      </div>

      <div className="data-list">
        {bookings.length ? (
          bookings.map((item) => (
            <article className="data-row" key={item.id}>
              <div>
                <strong>{item.space?.name || item.spaceName || 'Library space'}</strong>
                <small>
                  {item.space?.location || item.spaceLocation || 'Library'} ·{' '}
                  {new Date(item.startAt).toLocaleString()} –{' '}
                  {new Date(item.endAt).toLocaleTimeString()}
                </small>
                <small>{item.purpose || 'Study session'}</small>
              </div>
              <div className="inline-actions">
                <span className={`status-tag ${item.status.toLowerCase()}`}>{item.status}</span>
                {item.status !== 'CANCELLED' ? (
                  <button
                    type="button"
                    className="button button-quiet button-sm"
                    disabled={busy}
                    onClick={() => void cancelBooking(item.id)}
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </article>
          ))
        ) : (
          <div className="empty-state">
            No space bookings yet.{' '}
            <Link className="back-link" style={{ margin: 0 }} href="/spaces">
              Explore study spaces.
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}