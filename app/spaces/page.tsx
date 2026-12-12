'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  createSpaceBooking,
  listSpaces,
  listUserBookings,
  updateBookingStatus,
} from '../lib/firestore-data';
import type { Space, SpaceBooking } from '../lib/types';
import { useAuth } from '../components/AuthProvider';

function localDateTimeValue(date: Date) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function friendlyPageError(cause: unknown, fallback: string) {
  const message = cause instanceof Error ? cause.message : '';
  if (message.toLowerCase().includes('missing or insufficient permissions')) {
    return fallback;
  }
  return message || fallback;
}

export default function SpacesPage() {
  const { user, loading } = useAuth();
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [bookings, setBookings] = useState<SpaceBooking[]>([]);
  const [spaceId, setSpaceId] = useState('');
  const [startAt, setStartAt] = useState(() =>
    localDateTimeValue(new Date(Date.now() + 60 * 60 * 1000)),
  );
  const [endAt, setEndAt] = useState(() =>
    localDateTimeValue(new Date(Date.now() + 2 * 60 * 60 * 1000)),
  );
  const [purpose, setPurpose] = useState('Quiet study');
  const [busy, setBusy] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setFetching(true);
    try {
      const available = await listSpaces(true);
      setSpaces(available);
      setSpaceId((current) =>
        current && available.some((item) => item.id === current)
          ? current
          : available[0]?.id || '',
      );
      if (user) {
        const userBookings = await listUserBookings(user.id);
        setBookings(userBookings);
      } else {
        setBookings([]);
      }
      setError('');
    } catch (cause) {
      setError(friendlyPageError(cause, 'Study-space information is temporarily unavailable. Please try again.'));
    } finally {
      setFetching(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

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
      await createSpaceBooking(user, {
        spaceId,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
        purpose,
      });
      setNotice('Your study space reservation has been confirmed.');
      await load();
    } catch (cause) {
      setError(friendlyPageError(cause, 'We could not complete that reservation. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function cancelReservation(bookingId: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await updateBookingStatus(bookingId, 'CANCELLED');
      setNotice('Your reservation was cancelled and the time slot has been released.');
      await load();
    } catch (cause) {
      setError(friendlyPageError(cause, 'We could not cancel this reservation. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <span className="eyebrow">A PLACE TO THINK</span>
      <h1 className="page-heading">Study spaces.</h1>
      <p className="section-subtitle">
        Choose a quiet room, plan your session, and reserve a guaranteed time slot with
        transaction-safe conflict detection.
      </p>

      {error ? (
        <div className="error-state" role="alert" style={{ marginTop: 18 }}>
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="panel" role="status">
          {notice}
        </div>
      ) : null}

      <div className="space-grid" style={{ marginTop: 24 }}>
        {spaces.map((space) => (
          <article className="space-card" key={space.id}>
            <span className="eyebrow">STUDY SPACE</span>
            <h3>{space.name}</h3>
            <p>{space.description || 'A dedicated library room for reading, writing, and quiet work.'}</p>
            <div className="book-card-foot">
              <span>
                {space.capacity} {space.capacity === 1 ? 'seat' : 'seats'}
              </span>
              <span>{space.location || 'Main Library'}</span>
            </div>
          </article>
        ))}
        {!fetching && !spaces.length ? (
          <div className="empty-state wide-span">
            No active spaces have been configured yet. A librarian can add study rooms from the
            Operations workspace.
          </div>
        ) : null}
      </div>

      <div className="review-layout">
        <div>
          <span className="eyebrow">RESERVE YOUR TIME</span>
          <h2 className="section-title">Make a booking</h2>
          {!user && !loading ? (
            <p className="muted-small" style={{ marginTop: 8 }}>
              You can browse rooms freely.{' '}
              <Link className="back-link" href="/login?next=/spaces">
                Sign in to reserve a slot.
              </Link>
            </p>
          ) : null}

          <form className="review-form booking-form" style={{ marginTop: 14 }} onSubmit={submit}>
            <label>
              Choose a space
              <select
                required
                value={spaceId}
                onChange={(event) => setSpaceId(event.target.value)}
                disabled={!spaces.length}
              >
                <option value="">Select a space</option>
                {spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Purpose
              <input
                className="field"
                maxLength={500}
                value={purpose}
                onChange={(event) => setPurpose(event.target.value)}
              />
            </label>

            <label>
              Start time
              <input
                className="field"
                type="datetime-local"
                required
                min={localDateTimeValue(new Date())}
                value={startAt}
                onChange={(event) => setStartAt(event.target.value)}
              />
            </label>

            <label>
              End time
              <input
                className="field"
                type="datetime-local"
                required
                min={startAt}
                value={endAt}
                onChange={(event) => setEndAt(event.target.value)}
              />
            </label>

            <div className="wide">
              <button
                className="button button-gold"
                type="submit"
                disabled={busy || !spaces.length || !user}
              >
                {busy ? 'Checking availability…' : 'Reserve study space'}
              </button>
            </div>
          </form>

          <p className="muted-small" style={{ marginTop: 10 }}>
            Overlapping active reservations are rejected atomically. Adjacent bookings are
            permitted.
          </p>
        </div>

        <div>
          <span className="eyebrow">YOUR RESERVATIONS</span>
          <h2 className="section-title">Upcoming bookings</h2>
          <div className="data-list" style={{ marginTop: 14 }}>
            {bookings.length ? (
              bookings.map((booking) => (
                <article className="data-row" key={booking.id}>
                  <div>
                    <strong>{booking.space?.name || booking.spaceName || 'Library space'}</strong>
                    <small>
                      {new Date(booking.startAt).toLocaleString()} –{' '}
                      {new Date(booking.endAt).toLocaleTimeString()}
                    </small>
                    <small>{booking.purpose || 'Study session'}</small>
                  </div>
                  <div className="inline-actions">
                    <span className={`status-tag ${booking.status.toLowerCase()}`}>
                      {booking.status}
                    </span>
                    {booking.status !== 'CANCELLED' ? (
                      <button
                        type="button"
                        className="button button-quiet button-sm"
                        disabled={busy}
                        onClick={() => void cancelReservation(booking.id)}
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state">
                {user ? 'Your reservations will appear here.' : 'Sign in to see your reservations.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}