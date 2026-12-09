'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import { useAuth } from '../components/AuthProvider';

type BorrowRequest = { id: string; status: string; requestedAt: string; dueDate?: string | null; returnedAt?: string | null; fineAmount?: number; book?: { title: string; author: string } | null };
type Booking = { id: string; startAt: string; endAt: string; status: string; purpose?: string | null; space?: { name: string; location?: string | null } | null };

export default function MyLibraryPage() {
  const { user, loading } = useAuth();
  const [borrows, setBorrows] = useState<BorrowRequest[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setBusy(true); setError('');
    try {
      const [borrowData, bookingData] = await Promise.all([
        apiFetch<BorrowRequest[]>('/reader/borrow-requests'), apiFetch<Booking[]>('/reader/bookings'),
      ]);
      setBorrows(borrowData); setBookings(bookingData);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load your library activity.'); }
    finally { setBusy(false); }
  }, [user]);

  useEffect(() => { void load(); }, [load]);
  if (loading) return <p className="muted-small">Checking your account…</p>;
  if (!user) return <div className="panel"><span className="eyebrow">MEMBER AREA</span><h1 className="page-heading">Your library.</h1><p>Sign in to see borrow requests and study-space bookings.</p><Link className="button button-gold" href="/login">Sign in</Link></div>;

  return <section>
    <span className="eyebrow">YOUR MEMBER ACCOUNT</span><h1 className="page-heading">Your library.</h1>
    <p className="section-subtitle">Welcome, {user.name}. Keep track of your requests and reservations.</p>
    <div className="stats-row" style={{ marginTop: 22 }}>
      <article className="stat-card"><small>ACCESS REQUESTS</small><strong>{borrows.length}</strong><span>Your book requests and status</span></article>
      <article className="stat-card"><small>SPACE BOOKINGS</small><strong>{bookings.length}</strong><span>Your upcoming and past visits</span></article>
      <article className="stat-card"><small>ACCOUNT TYPE</small><strong style={{ fontSize: 21 }}>{user.role}</strong><span>Member access level</span></article>
    </div>
    {error ? <div className="error-state" role="alert">{error}</div> : null}
    <div className="catalogue-toolbar"><div><span className="eyebrow">ACCESS ACTIVITY</span><h2 className="section-title">Book requests</h2></div><button className="button button-quiet" onClick={() => void load()} disabled={busy}>{busy ? 'Refreshing…' : 'Refresh'}</button></div>
    <div className="data-list">
      {borrows.length ? borrows.map((item) => <article className="data-row" key={item.id}>
        <div><strong>{item.book?.title || 'Published book'}</strong><small>{item.book?.author || 'Author details unavailable'} · Requested {new Date(item.requestedAt).toLocaleDateString()}</small>
          {item.dueDate ? <small>Due {new Date(item.dueDate).toLocaleDateString()} · Fine KES {Number(item.fineAmount || 0).toFixed(2)}</small> : null}</div>
        <span className={`status-pill ${item.status.toLowerCase()}`}>{item.status}</span>
      </article>) : <div className="empty-state">You have not submitted an access request yet. <Link href="/">Explore the live catalogue.</Link></div>}
    </div>
    <div className="catalogue-toolbar"><div><span className="eyebrow">YOUR RESERVATIONS</span><h2 className="section-title">Study-space bookings</h2></div><Link className="button button-gold" href="/spaces">Book a space</Link></div>
    <div className="data-list">
      {bookings.length ? bookings.map((item) => <article className="data-row" key={item.id}>
        <div><strong>{item.space?.name || 'Library space'}</strong><small>{item.space?.location || 'Library'} · {new Date(item.startAt).toLocaleString()} – {new Date(item.endAt).toLocaleTimeString()}</small><small>{item.purpose || 'Study session'}</small></div>
        <span className={`status-pill ${item.status.toLowerCase()}`}>{item.status}</span>
      </article>) : <div className="empty-state">No space bookings yet. <Link href="/spaces">Explore study spaces.</Link></div>}
    </div>
  </section>;
}