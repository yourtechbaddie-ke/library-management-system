'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api-client';
import { useAuth } from '../components/AuthProvider';

type Space = { id: number; name: string; description?: string | null; capacity: number; location?: string | null };
type Booking = { id: number; startAt: string; endAt: string; status: string; purpose?: string | null; space: Space };

function localDateTimeValue(date: Date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export default function SpacesPage() {
  const { user, loading } = useAuth();
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [spaceId, setSpaceId] = useState('');
  const [startAt, setStartAt] = useState(localDateTimeValue(new Date(Date.now() + 60 * 60 * 1000)));
  const [endAt, setEndAt] = useState(localDateTimeValue(new Date(Date.now() + 2 * 60 * 60 * 1000)));
  const [purpose, setPurpose] = useState('Quiet study');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const available = await apiFetch<Space[]>('/spaces');
      setSpaces(available);
      if (available.length && !spaceId) setSpaceId(String(available[0].id));
      if (user) {
        const mine = await apiFetch<Booking[]>('/reader/bookings');
        setBookings(mine);
      } else {
        setBookings([]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load library spaces.');
    }
  }, [user, spaceId]);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    if (!user) {
      setError('Please sign in before reserving a study space.');
      setBusy(false);
      return;
    }
    const start = new Date(startAt);
    const end = new Date(endAt);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setError('Choose a valid end time later than the start time.');
      setBusy(false);
      return;
    }
    try {
      await apiFetch('/bookings', {
        method: 'POST',
        body: JSON.stringify({ spaceId: Number(spaceId), startAt: start.toISOString(), endAt: end.toISOString(), purpose }),
      });
      setNotice('Your space booking has been confirmed.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reserve this space.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <span className="eyebrow">A PLACE TO THINK</span>
      <h1 className="page-heading">Study spaces.</h1>
      <p className="section-subtitle">Choose a quiet corner, plan your time and reserve a space for focused work.</p>
      {error ? <div className="error-state" role="alert" style={{ marginTop: 18 }}>{error}</div> : null}
      {notice ? <div className="panel" role="status">{notice}</div> : null}
      <div className="space-grid" style={{ marginTop: 24 }}>
        {spaces.map((space) => (
          <article className="space-card" key={space.id}>
            <span className="eyebrow">SPACE {String(space.id).padStart(2, '0')}</span>
            <h3>{space.name}</h3>
            <p>{space.description || 'A dedicated library space for reading, study and quiet work.'}</p>
            <div className="book-card-foot"><span>{space.capacity} {space.capacity === 1 ? 'seat' : 'seats'}</span><span>{space.location || 'Library'}</span></div>
          </article>
        ))}
        {!spaces.length ? <div className="empty-state">No active spaces are listed at the moment. Please check back later.</div> : null}
      </div>
      <div className="review-layout">
        <div>
          <span className="eyebrow">RESERVE YOUR TIME</span>
          <h2 className="section-title">Make a booking</h2>
          {!user && !loading ? <p className="muted-small">You can explore spaces without signing in. <Link className="back-link" href="/login">Sign in to reserve a slot.</Link></p> : null}
          <form className="review-form booking-form" onSubmit={submit}>
            <label>Choose a space<select required value={spaceId} onChange={(event) => setSpaceId(event.target.value)} disabled={!spaces.length}><option value="">Select a space</option>{spaces.map((space) => <option key={space.id} value={space.id}>{space.name}</option>)}</select></label>
            <label>Purpose<input className="field" maxLength={500} value={purpose} onChange={(event) => setPurpose(event.target.value)} /></label>
            <label>Start time<input className="field" type="datetime-local" required min={localDateTimeValue(new Date())} value={startAt} onChange={(event) => setStartAt(event.target.value)} /></label>
            <label>End time<input className="field" type="datetime-local" required min={startAt} value={endAt} onChange={(event) => setEndAt(event.target.value)} /></label>
            <div className="wide"><button className="button button-gold" type="submit" disabled={busy || !spaces.length || !user}>{busy ? 'Checking availability…' : 'Reserve study space'}</button></div>
          </form>
          <p className="muted-small">Overlapping active bookings are rejected by the API. Adjacent time slots are allowed.</p>
        </div>
        <div>
          <span className="eyebrow">YOUR RESERVATIONS</span>
          <h2 className="section-title">Upcoming bookings</h2>
          <div className="data-list" style={{ marginTop: 17 }}>
            {bookings.length ? bookings.map((booking) => <article className="data-row" key={booking.id}><div><strong>{booking.space.name}</strong><small>{new Date(booking.startAt).toLocaleString()} – {new Date(booking.endAt).toLocaleTimeString()}</small><small>{booking.purpose || 'Study session'}</small></div><span className="status-pill">{booking.status}</span></article>) : <div className="empty-state">{user ? 'Your bookings will appear here.' : 'Sign in to see your reservations.'}</div>}
          </div>
        </div>
      </div>
    </section>
  );
}